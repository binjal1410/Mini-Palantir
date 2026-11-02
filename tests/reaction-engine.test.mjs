import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import vm from "node:vm";

function load(name, dependencies = {}) {
  const source = fs.readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const loaded = { exports: {} };
  vm.runInNewContext(compiled, { exports: loaded.exports, module: loaded, Intl, Date, require: path => dependencies[path] });
  return loaded.exports;
}
const engine = load("reaction-engine");
const { getTransactionSignals: signals, getTransactionReaction: primary, getCalendarReactions: calendar, getBudgetReaction: budget, getSyncReaction: sync, inferCategory, isIncoming, riveMoodFor } = engine;
const tx = (id, amount, occurredAt = "2026-11-01T12:00:00+07:00", merchant = "Warteg") => ({ id, amount, occurredAt, merchant, category: "food" });
const prior = [tx("old1", 15000, "2026-10-28T12:00:00+07:00"), tx("old2", 15000, "2026-10-29T12:00:00+07:00"), tx("old3", 15000, "2026-10-30T12:00:00+07:00")];
const has = (transaction, kind, history = prior) => signals(transaction, history).some(item => item.kind === kind);
const now = new Date("2026-11-02T08:00:00+07:00");
const coverage = { start: "2026-10-01", through: "2026-11-02" };

test("nominal boundaries and three-times prior average", () => {
  assert.ok(has(tx("a", 29999), "small"));
  for (const amount of [30000, 50000, 100000]) assert.ok(has(tx("a", amount), "medium", []));
  assert.ok(has(tx("a", 100001), "large", []));
  assert.ok(has(tx("a", 50000), "large"));
  assert.ok(!has(tx("a", 45000), "large"));
});
test("repeat merchant is case-insensitive, bounded to prior 14 days", () => {
  assert.ok(has(tx("a", 15000, undefined, " WARTEG "), "repeat"));
  const future = [tx("f1", 15000, "2026-11-03T12:00:00+07:00"), tx("f2", 15000, "2026-11-04T12:00:00+07:00")];
  assert.ok(!has(tx("a", 15000), "repeat", future));
  assert.ok(has(tx("a", 15000), "new-merchant", future));
  assert.ok(!has(tx("a", 15000), "repeat", [tx("o1", 15000, "2026-10-01T12:00:00+07:00"), tx("o2", 15000, "2026-10-02T12:00:00+07:00")]));
});
test("late night uses Jakarta independently of host timezone", () => {
  for (const date of ["2026-11-01T15:00:00Z", "2026-11-01T04:59:00+07:00"]) assert.ok(has(tx("a", 10000, date), "late"));
  assert.ok(!has(tx("a", 10000, "2026-11-01T05:00:00+07:00"), "late"));
});
test("new large merchant and unusual frequency prioritize investigation", () => {
  assert.equal(primary(tx("a", 250000, undefined, "Baru"), prior).kind, "anomaly");
  assert.equal(primary(tx("a", 250000), prior).kind, "large");
  const rapid = Array.from({ length: 4 }, (_, n) => tx(String(n), 10000, `2026-11-01T11:${50+n}:00+07:00`));
  assert.equal(primary(tx("a", 10000), rapid).kind, "anomaly");
});
test("credit and negative amounts celebrate without outgoing warnings", () => {
  for (const transaction of [{ ...tx("a", 200000), direction: "incoming" }, tx("b", -50000)]) {
    assert.ok(isIncoming(transaction)); assert.equal(primary(transaction, prior).kind, "income");
    assert.equal(signals(transaction, prior).length, 1);
  }
});
test("categories recognize merchant keywords", () => {
  for (const [merchant, category] of [["Kopi", "food"], ["Grab", "transport"], ["Shopee", "shopping"], ["PLN", "bills"], ["Netflix", "entertainment"], ["XYZ", "other"]]) assert.equal(inferCategory(merchant), category);
  assert.ok(has(tx("a", 20000), "category"));
});
test("first transaction is per Jakarta day, never using future history", () => {
  assert.ok(has(tx("a", 20000), "first-day"));
  assert.ok(!has(tx("a", 20000), "first-day", [tx("b", 20000, "2026-11-01T01:00:00+07:00")]));
});
test("budget only warns for configured positive budget at 80 percent", () => {
  assert.equal(budget(100, 0), null); assert.equal(budget(799, 1000), null);
  assert.equal(budget(800, 1000).kind, "budget"); assert.equal(riveMoodFor(budget(850, 1000)), "warning");
  assert.match(budget(1100, 1000).title, /sudah/);
});
test("daily and streak reactions require complete sync coverage", () => {
  assert.equal(calendar([], now).length, 0);
  assert.equal(calendar([], now, { ...coverage, through: "2026-11-01" }).length, 0);
  const items = calendar([], now, coverage);
  assert.ok(items.some(item => item.kind === "zero-day"));
  assert.ok(items.some(item => item.kind === "streak" && item.title.includes("14")));
  for (const days of [3, 7]) {
    const start = new Date(now.getTime() - days * 86400000).toISOString().slice(0,10);
    assert.ok(calendar([], now, { ...coverage, start }).some(item => item.kind === "streak" && item.title.includes(String(days))));
  }
});
test("streak breaks only after a completed day with a large expense", () => {
  const items = calendar([tx("big", 150000, "2026-11-01T12:00:00+07:00")], now, coverage);
  assert.ok(items.some(item => item.kind === "streak-broken"));
  assert.ok(!items.some(item => item.kind === "zero-day" || item.kind === "streak"));
});
test("weekly compares two covered, completed 7-day windows", () => {
  const expenses = [tx("before", 200000, "2026-10-21T12:00:00+07:00"), tx("current", 100000, "2026-10-31T12:00:00+07:00")];
  const weekly = calendar(expenses, now, coverage).find(item => item.kind === "weekly");
  assert.equal(weekly.mood, "celebrating");
  assert.ok(!calendar(expenses, new Date("2026-11-03T08:00:00+07:00"), { ...coverage, through: "2026-11-03" }).some(item => item.kind === "weekly"));
});
test("sync phases and 15 previews all have a valid Rive pose", () => {
  assert.equal(riveMoodFor(sync("start")), "sync"); assert.equal(riveMoodFor(sync("complete", 2)), "happy");
  assert.equal(sync("error").kind, "sync-error");
  const { reactionPreviews } = load("reaction-previews", { "./reaction-engine": engine });
  assert.equal(reactionPreviews.length, 15);
  for (const preview of reactionPreviews) { assert.ok(preview.reaction, preview.label); assert.ok(riveMoodFor(preview.reaction), preview.label); }
});
test("invalid records and income do not falsely create spending streak breaks", () => {
  assert.equal(primary(tx("a", NaN), []).kind, "anomaly");
  assert.ok(calendar([{ ...tx("credit", 200000), direction: "incoming" }], now, coverage).some(item => item.kind === "streak"));
});
