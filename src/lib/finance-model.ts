import { isIncoming, jakartaDay, type TransactionCategory } from "./reaction-engine";
import { categoryNames, merchantKey, money, type Budget, type EnrichedTransaction, type Workspace } from "./workspace";

const DAY = 86400000;
export const dayTime = (day: string) => Date.parse(`${day}T00:00:00+07:00`);
export const dayShift = (day: string, offset: number) => jakartaDay(new Date(dayTime(day) + offset * DAY));
export function monthShift(month: string, offset: number): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
export const inMonth = (rows: EnrichedTransaction[], month: string) => month === "all" ? rows : rows.filter(item => jakartaDay(item.occurredAt).startsWith(month));
export function periodDays(rows: EnrichedTransaction[], period: string, today: string): number {
  const outgoing = rows.filter(item => !isIncoming(item));
  if (!outgoing.length) return 1;
  const dates = outgoing.map(item => jakartaDay(item.occurredAt)).sort();
  const start = period === "all" ? dates[0] : `${period}-01`;
  const end = period === "all" ? (today || dates.at(-1)!) : period === today.slice(0, 7) ? today : dayShift(`${monthShift(period, 1)}-01`, -1);
  return Math.max(1, Math.floor((dayTime(end) - dayTime(start)) / DAY) + 1);
}
export function averageDailySpending(rows: EnrichedTransaction[], period: string, today: string): number {
  return totals(rows).outgoing / periodDays(rows, period, today);
}
export function totals(rows: EnrichedTransaction[]) {
  const outgoing = rows.filter(item => !isIncoming(item)).reduce((sum, item) => sum + Math.abs(item.amount), 0);
  const incoming = rows.filter(isIncoming).reduce((sum, item) => sum + Math.abs(item.amount), 0);
  return { outgoing, incoming, net: incoming - outgoing, count: rows.length };
}
export function categoryTotals(rows: EnrichedTransaction[]) {
  return Object.entries(categoryNames).map(([id, name]) => ({ id: id as TransactionCategory, name, amount: totals(rows.filter(item => item.category === id)).outgoing })).sort((a, b) => b.amount - a.amount);
}
const median = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b); const n = sorted.length; return n ? n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : 0; };
export type Recurring = { id: string; merchant: string; amount: number; interval: number; cadence: string; count: number; confidence: "high" | "medium"; nextDate: string; category: TransactionCategory; confirmed: boolean };
function nextCadence(day: string, interval: number): string {
  if (interval === 30 || interval === 90 || interval === 365) {
    const next = monthShift(day.slice(0, 7), interval === 30 ? 1 : interval === 90 ? 3 : 12);
    const last = new Date(Date.UTC(Number(next.slice(0, 4)), Number(next.slice(5, 7)), 0)).getUTCDate();
    return `${next}-${String(Math.min(Number(day.slice(8)), last)).padStart(2, "0")}`;
  }
  return dayShift(day, interval);
}
export function detectRecurring(rows: EnrichedTransaction[], today: string, overrides: Workspace["recurring"] = {}): Recurring[] {
  const groups = new Map<string, EnrichedTransaction[]>();
  for (const item of rows) {
    if (isIncoming(item) || item.amount <= 0 || jakartaDay(item.occurredAt) > today) continue;
    const key = merchantKey(item.merchant);
    if (overrides[key] === "ignored") continue;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const result: Recurring[] = [];
  for (const [id, group] of groups) {
    const uniqueDays = [...new Map(group.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt)).map(item => [jakartaDay(item.occurredAt), item])).values()];
    if (uniqueDays.length < 2) continue;
    const knownBill = ["bills", "entertainment"].includes(uniqueDays.at(-1)!.category) || /netflix|spotify|pln|internet|kontrakan|sewa|rent|subscription|langganan/i.test(id);
    if (uniqueDays.length < 3 && !knownBill) continue;
    const gaps = uniqueDays.slice(1).map((item, index) => Math.round((dayTime(jakartaDay(item.occurredAt)) - dayTime(jakartaDay(uniqueDays[index].occurredAt))) / DAY));
    const candidates = [{ interval: 7, tolerance: 2, cadence: "Mingguan" }, { interval: 14, tolerance: 3, cadence: "Dua mingguan" }, { interval: 30, tolerance: 5, cadence: "Bulanan" }, { interval: 90, tolerance: 10, cadence: "Tiga bulanan" }, { interval: 365, tolerance: 20, cadence: "Tahunan" }];
    const match = candidates.find(candidate => Math.abs(median(gaps) - candidate.interval) <= candidate.tolerance && gaps.filter(gap => Math.abs(gap - candidate.interval) <= candidate.tolerance).length / gaps.length >= .7);
    if (!match) continue;
    const amount = median(uniqueDays.map(item => item.amount));
    const variation = median(uniqueDays.map(item => Math.abs(item.amount - amount))) / Math.max(1, amount);
    if (variation > .4 && !["bills", "entertainment"].includes(uniqueDays.at(-1)!.category)) continue;
    let nextDate = nextCadence(jakartaDay(uniqueDays.at(-1)!.occurredAt), match.interval);
    let guard = 0;
    while (nextDate < today && guard++ < 1000) nextDate = nextCadence(nextDate, match.interval);
    result.push({ id, merchant: group.at(-1)!.merchant, amount, interval: match.interval, cadence: match.cadence, count: uniqueDays.length, confidence: uniqueDays.length >= 3 && variation <= .2 ? "high" : "medium", nextDate, category: uniqueDays.at(-1)!.category, confirmed: overrides[id] === "confirmed" });
  }
  return result.sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}
export type Anomaly = { transaction: EnrichedTransaction; reason: string; severity: "attention" | "high" };
export function detectAnomalies(rows: EnrichedTransaction[]): Anomaly[] {
  const result: Anomaly[] = [];
  for (const item of rows) {
    if (isIncoming(item)) continue;
    const at = Date.parse(item.occurredAt);
    const prior = rows.filter(other => other.id !== item.id && !isIncoming(other) && Date.parse(other.occurredAt) < at && Date.parse(other.occurredAt) >= at - 30 * DAY);
    const sameCategory = prior.filter(other => other.category === item.category);
    const typical = median(sameCategory.map(other => other.amount));
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hourCycle: "h23" }).format(new Date(item.occurredAt)));
    const burst = prior.filter(other => Date.parse(other.occurredAt) >= at - 3600000).length;
    if (sameCategory.length >= 3 && item.amount > Math.max(100000, typical * 3)) result.push({ transaction: item, reason: `${money(item.amount)} melebihi 3× nominal tipikal kategori ${categoryNames[item.category].toLowerCase()} (${money(typical)}).`, severity: "high" });
    else if (item.amount > 100000 && (hour >= 22 || hour < 5)) result.push({ transaction: item, reason: "Nominal besar tercatat pada jam 22.00–05.00 WIB.", severity: "attention" });
    else if (burst >= 4) result.push({ transaction: item, reason: "Sedikitnya lima transaksi keluar dalam satu jam.", severity: "attention" });
  }
  return result.sort((a, b) => Date.parse(b.transaction.occurredAt) - Date.parse(a.transaction.occurredAt));
}
export function suggestBudgets(rows: EnrichedTransaction[], month: string): Budget[] {
  const months = [1, 2, 3].map(offset => monthShift(month, -offset));
  return ["all", ...Object.keys(categoryNames)].flatMap(category => {
    const amounts = months.map(value => totals(inMonth(rows, value).filter(item => category === "all" || item.category === category)).outgoing).filter(amount => amount > 0);
    if (!amounts.length) return [];
    return [{ month, category: category as Budget["category"], limit: Math.ceil(median(amounts) * 1.05 / 10000) * 10000 }];
  });
}
export type Insight = { id: string; title: string; text: string; tone: "positive" | "warning" | "neutral"; action: string; target: string };
export function smartInsights(rows: EnrichedTransaction[], month: string, workspace: Workspace, today: string): Insight[] {
  const current = inMonth(rows, month), sum = totals(current), result: Insight[] = [];
  const previous = inMonth(rows, monthShift(month, -1));
  const comparable = month === today.slice(0, 7) ? previous.filter(item => Number(jakartaDay(item.occurredAt).slice(8)) <= Number(today.slice(8))) : previous;
  const before = totals(comparable).outgoing;
  if (before > 0) {
    const percent = Math.round((sum.outgoing - before) / before * 100);
    result.push({ id: "trend", title: percent <= 0 ? "Pengeluaran lebih terjaga" : "Pengeluaran meningkat", text: `${percent <= 0 ? "Turun" : "Naik"} ${Math.abs(percent)}% dibanding periode setara bulan sebelumnya (${money(before)}).`, tone: percent <= 0 ? "positive" : "warning", action: "Lihat transaksi", target: "transactions" });
  }
  const largest = categoryTotals(current)[0];
  if (largest?.amount > 0) result.push({ id: "category", title: `${largest.name} paling dominan`, text: `${money(largest.amount)} atau ${Math.round(largest.amount / sum.outgoing * 100)}% dari pengeluaran periode ini.`, tone: "neutral", action: "Tinjau budget", target: "budgets" });
  const budget = workspace.budgets.find(item => item.month === month && item.category === "all");
  if (budget && sum.outgoing / budget.limit >= .8) result.unshift({ id: "budget", title: sum.outgoing > budget.limit ? "Budget sudah terlewati" : "Budget mendekati batas", text: `${Math.round(sum.outgoing / budget.limit * 100)}% dari batas ${money(budget.limit)} sudah terpakai.`, tone: "warning", action: "Atur budget", target: "budgets" });
  const anomalies = detectAnomalies(rows).filter(item => jakartaDay(item.transaction.occurredAt).startsWith(month));
  if (anomalies.length) result.push({ id: "anomaly", title: `${anomalies.length} transaksi perlu ditinjau`, text: "Nominal atau waktu berbeda dari kebiasaan yang terlihat. Sinyal ini belum membuktikan transaksi bermasalah.", tone: "warning", action: "Periksa sinyal", target: "insights" });
  const unreviewed = current.filter(item => !item.reviewed).length;
  if (unreviewed) result.push({ id: "review", title: "Rapikan catatan sedikit demi sedikit", text: `${unreviewed} transaksi belum ditinjau. Tambahkan catatan atau koreksi kategori agar insight semakin relevan.`, tone: "neutral", action: "Tinjau sekarang", target: "transactions" });
  return result;
}
export function narrative(rows: EnrichedTransaction[], start: string, end: string): string {
  const scoped = rows.filter(item => jakartaDay(item.occurredAt) >= start && jakartaDay(item.occurredAt) <= end);
  if (!scoped.length) return "Belum ada transaksi tercatat untuk periode ini. Sinkronkan Gmail atau pilih periode lain.";
  const sum = totals(scoped), category = categoryTotals(scoped)[0];
  const days = Math.max(1, Math.round((dayTime(end) - dayTime(start)) / DAY) + 1);
  const prior = rows.filter(item => jakartaDay(item.occurredAt) >= dayShift(start, -days) && jakartaDay(item.occurredAt) < start);
  const old = totals(prior).outgoing;
  const comparison = old > 0 ? ` Pengeluaran ${sum.outgoing <= old ? "turun" : "naik"} ${Math.abs(Math.round((sum.outgoing - old) / old * 100))}% dibanding ${days} hari sebelumnya.` : " Belum ada data pembanding yang cukup untuk menghitung perubahan.";
  return `Pada ${start} sampai ${end}, ada ${sum.count} transaksi: ${money(sum.outgoing)} keluar dan ${money(sum.incoming)} masuk.${comparison}${category.amount ? ` Porsi terbesar adalah ${category.name.toLowerCase()}, sebesar ${money(category.amount)}.` : ""} Arus bersih transaksi tercatat ${money(sum.net)}; angka ini bukan saldo rekening.`;
}
export function forecast(rows: EnrichedTransaction[], workspace: Workspace, today: string, horizon = 30) {
  const history = rows.filter(item => jakartaDay(item.occurredAt) >= dayShift(today, -30) && jakartaDay(item.occurredAt) < today);
  const recurring = detectRecurring(rows, today, workspace.recurring).filter(item => item.confirmed);
  const recurringKeys = new Set(recurring.map(item => item.id));
  const variable = history.filter(item => !recurringKeys.has(merchantKey(item.merchant)));
  const earliest = history.length ? history.reduce((day, item) => jakartaDay(item.occurredAt) < day ? jakartaDay(item.occurredAt) : day, today) : today;
  const observedDays = Math.max(1, Math.min(30, Math.round((dayTime(today) - dayTime(earliest)) / DAY)));
  const daily = totals(variable).net / observedDays;
  const hasBalance = workspace.cash.openingBalance !== null;
  const initial = hasBalance ? workspace.cash.openingBalance! + totals(rows.filter(item => jakartaDay(item.occurredAt) >= workspace.cash.asOf && jakartaDay(item.occurredAt) <= today)).net : 0;
  let value = initial;
  const points = [{ day: today, value }];
  for (let offset = 1; offset <= horizon; offset++) {
    const day = dayShift(today, offset);
    value += daily;
    for (const item of recurring) {
      let date = item.nextDate, guard = 0;
      while (date < day && guard++ < 20) date = nextCadence(date, item.interval);
      if (date === day) value -= item.amount;
    }
    points.push({ day, value: Math.round(value) });
  }
  return { points, initial, ending: Math.round(value), daily: Math.round(daily), hasBalance, observedDays, recurringCount: recurring.length, sufficient: observedDays >= 7 && history.length >= 3 };
}
function parseAmount(value: string): number | null {
  const match = value.replace(/rp/gi, "").match(/^([\d.,]+)(rb|ribu|k|jt|juta|m)?$/i);
  if (!match) return null;
  const unit = (match[2] ?? "").toLowerCase();
  const number = Number(unit ? match[1].replace(",", ".") : match[1].replace(/[.,]/g, ""));
  return number * (["rb", "ribu", "k"].includes(unit) ? 1000 : ["jt", "juta"].includes(unit) ? 1000000 : unit === "m" ? 1e9 : 1);
}
export type TransactionFilters = { query: string; category: string; direction: string; start: string; end: string; min: string; max: string; review: string };
export function filterTransactions(rows: EnrichedTransaction[], filters: TransactionFilters) {
  const tokens = filters.query.toLowerCase().replace(/([<>]=?|=)\s+(\d)/g, "$1$2").match(/"[^"]+"|\S+/g) ?? [];
  return rows.filter(item => {
    const day = jakartaDay(item.occurredAt), amount = Math.abs(item.amount);
    if (filters.category && item.category !== filters.category) return false;
    if (filters.direction && (isIncoming(item) ? "incoming" : "outgoing") !== filters.direction) return false;
    if (filters.start && day < filters.start || filters.end && day > filters.end) return false;
    if (filters.min && amount < Number(filters.min) || filters.max && amount > Number(filters.max)) return false;
    if (filters.review === "unreviewed" && item.reviewed || filters.review === "reviewed" && !item.reviewed) return false;
    const haystack = `${item.merchant} ${categoryNames[item.category]} ${item.category} ${item.note} ${item.tags.join(" ")} ${day} ${amount}`.toLowerCase();
    return tokens.every(token => {
      const comparison = token.match(/^(>=|<=|>|<|=)(.+)$/);
      if (comparison) { const n = parseAmount(comparison[2]); if (n === null) return false; return comparison[1] === ">" ? amount > n : comparison[1] === "<" ? amount < n : comparison[1] === ">=" ? amount >= n : comparison[1] === "<=" ? amount <= n : amount === n; }
      if (token.startsWith("#")) return item.tags.some(tag => tag.includes(token.slice(1)));
      return haystack.includes(token.replace(/^"|"$/g, ""));
    });
  });
}
