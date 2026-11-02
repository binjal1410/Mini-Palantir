import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
const cache = {};
function load(name) {
  if (cache[name]) return cache[name];
  const source = fs.readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 } }).outputText;
  const loaded = { exports: {} }; cache[name] = loaded.exports;
  vm.runInNewContext(compiled, { module: loaded, exports: loaded.exports, Intl, Date, require: id => load(id.replace("./", "")) });
  return loaded.exports;
}
const model = load("finance-model"), workspace = load("workspace");
const { enrichTransactions, emptyWorkspace, merchantKey } = workspace;
const raw = (id, date, amount = 100000, merchant = "Netflix", category = "entertainment") => ({ id, merchant, amount, category, occurredAt: `${date}T12:00:00+07:00`, direction: "outgoing" });
const enrich = rows => enrichTransactions(rows, emptyWorkspace);
test("corrections persist per transaction and teach future merchant transactions", () => {
  const state = { ...emptyWorkspace, annotations: { a: { note: "Bayar kantor", tags: ["kerja"], category: "bills" } }, rules: { [merchantKey("  NETFLIX ")]: "shopping" } };
  const rows = enrichTransactions([raw("a", "2026-11-01"), raw("b", "2026-11-02"), raw("c", "2026-11-03", 20000, "Warteg", "food")], state);
  assert.equal(rows[0].category, "bills"); assert.equal(rows[0].categorySource, "manual"); assert.equal(rows[0].note, "Bayar kantor");
  assert.equal(rows[1].category, "shopping"); assert.equal(rows[1].categorySource, "learned"); assert.equal(rows[2].category, "food");
});
test("smart search combines merchant, note, tags, numeric units and date filters", () => {
  const rows = enrich([raw("a", "2026-11-01", 75000, "Kopi Bersama", "food"), raw("b", "2026-10-01", 20000, "Kopi Bersama", "food")]);
  rows[0].note = "Diskusi kantor"; rows[0].tags = ["kerja"];
  const base = { query: 'kopi kantor #kerja >50rb <=100000', category: "food", direction: "outgoing", review: "", start: "2026-11-01", end: "2026-11-30", min: "", max: "" };
  assert.equal(model.filterTransactions(rows, base).length, 1);
  assert.equal(model.filterTransactions(rows, { ...base, query: ">1jt" }).length, 0);
  assert.equal(model.filterTransactions(rows, { ...base, query: "<=50.000" }).length, 0);
});
test("recurring needs consistent cadence and does not mistake frequent meals for a subscription", () => {
  const rows = enrich([raw("a", "2026-08-01"), raw("b", "2026-09-01"), raw("c", "2026-10-01"), ...Array.from({ length: 6 }, (_, n) => raw(`food-${n}`, `2026-10-${String(n+1).padStart(2, "0")}`, 20000, "Warteg", "food"))]);
  const detected = model.detectRecurring(rows, "2026-10-15");
  assert.equal(detected.length, 1); assert.equal(detected[0].merchant, "Netflix"); assert.equal(detected[0].nextDate, "2026-11-01"); assert.equal(detected[0].confirmed, false);
  assert.equal(model.detectRecurring(rows, "2026-10-15", { netflix: "ignored" }).length, 0);
  assert.equal(model.detectRecurring(rows, "2026-10-15", { netflix: "confirmed" })[0].confirmed, true);
});
test("monthly recurrence clamps to real month-end dates", () => {
  const rows = enrich([raw("a", "2026-11-30"), raw("b", "2026-12-31"), raw("c", "2027-01-31")]);
  assert.equal(model.detectRecurring(rows, "2027-02-01")[0].nextDate, "2027-02-28");
});
test("anomaly baselines use preceding records and exclude incoming funds", () => {
  const rows = enrich([raw("a", "2026-10-01", 20000), raw("b", "2026-10-02", 20000), raw("c", "2026-10-03", 20000), raw("large", "2026-10-04", 500000)]);
  assert.equal(model.detectAnomalies(rows).length, 1); assert.equal(model.detectAnomalies(rows)[0].transaction.id, "large");
  rows[3].direction = "incoming"; assert.equal(model.detectAnomalies(rows).length, 0);
});
test("budget suggestions ignore current partial month and do not count income as spending", () => {
  const rows = enrich([raw("a", "2026-08-01", 100000), raw("b", "2026-09-01", 100000), raw("c", "2026-10-01", 200000), raw("now", "2026-11-01", 10000000)]);
  const suggestion = model.suggestBudgets(rows, "2026-11").find(item => item.category === "all");
  assert.equal(suggestion.limit, 110000);
});
test("forecast with no entered bank balance is a cash delta, not invented balance", () => {
  const rows = enrich(Array.from({ length: 10 }, (_, n) => raw(String(n), `2026-10-${String(n+1).padStart(2,"0")}`, 10000, `Shop ${n}`, "shopping")));
  const result = model.forecast(rows, emptyWorkspace, "2026-10-11");
  assert.equal(result.hasBalance, false); assert.equal(result.initial, 0); assert.equal(result.ending, -300000); assert.equal(result.sufficient, true);
  const explicit = model.forecast(rows, { ...emptyWorkspace, cash: { openingBalance: 1000000, asOf: "2026-10-01" } }, "2026-10-11");
  assert.equal(explicit.initial, 900000); assert.equal(explicit.ending, 600000);
});
test("forecast only treats confirmed recurring as fixed bills without double counting", () => {
  const rows = enrich([raw("a", "2026-08-01"), raw("b", "2026-09-01"), raw("c", "2026-10-01")]);
  const result = model.forecast(rows, { ...emptyWorkspace, recurring: { netflix: "confirmed" } }, "2026-10-02");
  assert.equal(result.recurringCount, 1); assert.equal(result.daily, 0); assert.equal(result.ending, -100000);
});
test("narrative follows exact selected dates and labels recorded cash flow", () => {
  const rows = enrich([raw("a", "2026-10-01", 10000), raw("b", "2026-11-01", 20000)]);
  const text = model.narrative(rows, "2026-11-01", "2026-11-02");
  assert.match(text, /1 transaksi/); assert.match(text, /bukan saldo rekening/);
});
