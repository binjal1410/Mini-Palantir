export type TransactionCategory = "housing" | "ai" | "internet" | "laundry" | "food" | "shopping" | "cafe" | "personal-care" | "transport" | "bills" | "entertainment" | "other";
export type Transaction = {
  id: string;
  merchant: string;
  amount: number;
  occurredAt: string;
  category: TransactionCategory;
  direction?: "incoming" | "outgoing";
};
export type CharacterMood = "calm" | "attentive" | "alert" | "investigating" | "sleepy" | "celebrating" | "curious" | "welcoming" | "syncing";
export type ReactionKind = "welcome" | "small" | "medium" | "large" | "repeat" | "late" | "category" | "streak" | "streak-broken" | "zero-day" | "income" | "anomaly" | "weekly" | "budget" | "first-day" | "new-merchant" | "sync-start" | "sync-complete" | "sync-error";
export type CharacterReaction = { kind: ReactionKind; mood: CharacterMood; title: string; dialog: string; priority: number; accent: string };
export type RiveMood = "idle" | "happy" | "panic" | "sleepy" | "detective" | "warning" | "sync";
const DAY = 86400000;
const rupiah = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
export function jakartaDay(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}
function hour(value: string | Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hourCycle: "h23" }).format(new Date(value)));
}
export function isIncoming(transaction: Transaction): boolean { return transaction.direction === "incoming" || transaction.amount < 0; }
export function inferCategory(merchant: string): TransactionCategory {
  const text = merchant.toLowerCase();
  if (/kost|kos\b|kontrakan|sewa|rent/.test(text)) return "housing";
  if (/openai|chatgpt|gemini|claude|anthropic|midjourney|deepseek|langchain/.test(text)) return "ai";
  if (/internet|wifi|indihome|biznet|myrepublic|telkom/.test(text)) return "internet";
  if (/laundry|cuci pakaian|dry clean/.test(text)) return "laundry";
  if (/nongkrong|starbucks|coffee shop|coffeehouse/.test(text)) return "cafe";
  if (/parfum|parfume|sabun|shampoo|toiletries|toilet|mandi|personal care/.test(text)) return "personal-care";
  if (/warteg|kopi|coffee|resto|makan|burger|pizza|bakso|cafe|kafe|ayam|food/.test(text)) return "food";
  if (/gojek|grab|ojol|taksi|taxi|kereta|bensin|pertamina|transjakarta|travel/.test(text)) return "transport";
  if (/pln|listrik|telkom|tagihan|cicilan|bpjs|klinik|rumah sakit|pdam|asuransi/.test(text)) return "bills";
  if (/netflix|spotify|bioskop|cinema|game|steam|hiburan/.test(text)) return "entertainment";
  if (/indomaret|alfamart|shopee|tokopedia|lazada|toko|mall|mart/.test(text)) return "shopping";
  return "other";
}
const reaction = (kind: ReactionKind, mood: CharacterMood, title: string, dialog: string, priority: number, accent = "mint"): CharacterReaction => ({ kind, mood, title, dialog, priority, accent });
export const welcomeReaction = reaction("welcome", "welcoming", "Aku siap menemani", "Pilih transaksi atau sinkronkan Gmail. Kita baca kebiasaan belanjamu bersama.", 0);
export function riveMoodFor(value: CharacterReaction): RiveMood {
  if (value.kind === "budget") return "warning";
  if (value.kind === "large") return "panic";
  if (value.mood === "syncing") return "sync";
  return ({ calm: "idle", attentive: "idle", alert: "warning", investigating: "detective", sleepy: "sleepy", celebrating: "happy", curious: "detective", welcoming: "happy" } as const)[value.mood];
}

export function getTransactionSignals(transaction: Transaction, recent: Transaction[], history = recent): CharacterReaction[] {
  if (!Number.isFinite(transaction.amount) || !Number.isFinite(Date.parse(transaction.occurredAt))) {
    return [reaction("anomaly", "investigating", "Data perlu diperiksa", "Nominal atau waktu transaksi tidak valid. Periksa data sumbernya.", 120, "orange")];
  }
  if (isIncoming(transaction)) {
    return [reaction("income", "celebrating", /refund|cashback/i.test(transaction.merchant) ? "Duit kembali!" : "Ada uang masuk!", `${rupiah(Math.abs(transaction.amount))} dari ${transaction.merchant}. Saldo bertambah, nice!`, 90)];
  }
  const at = Date.parse(transaction.occurredAt);
  const prior = history.filter(item => item.id !== transaction.id && !isIncoming(item) && Date.parse(item.occurredAt) <= at);
  const last30 = prior.filter(item => Date.parse(item.occurredAt) >= at - 30 * DAY);
  const average = last30.length ? last30.reduce((sum, item) => sum + item.amount, 0) / last30.length : 0;
  const large = transaction.amount > 100000 || (last30.length >= 3 && average > 0 && transaction.amount > average * 3);
  const late = hour(transaction.occurredAt) >= 22 || hour(transaction.occurredAt) < 5;
  const sameMerchant = prior.filter(item => item.merchant.trim().toLowerCase() === transaction.merchant.trim().toLowerCase());
  const repeated = sameMerchant.filter(item => Date.parse(item.occurredAt) >= at - 14 * DAY).length + 1 >= 3;
  const frequency = prior.filter(item => Date.parse(item.occurredAt) >= at - 3600000).length + 1 >= 5;
  const isNew = sameMerchant.length === 0;
  const signals: CharacterReaction[] = [];
  if ((isNew && large) || (late && large) || frequency) signals.push(reaction("anomaly", "investigating", "Pola tidak biasa", frequency ? "Transaksi sangat sering dalam satu jam. Mari periksa rinciannya; ini belum tentu transaksi mencurigakan." : `${transaction.merchant}: nominal besar ${late ? "pada larut malam" : "di merchant yang belum muncul pada riwayat sebelumnya"}. Mari kita periksa.`, 110, "orange"));
  if (large) signals.push(reaction("large", "alert", "Transaksi besar", `Wah, ${rupiah(transaction.amount)} cukup besar. ${last30.length >= 3 && transaction.amount > average * 3 ? "Lebih dari tiga kali rata-rata 30 hari sebelumnya." : "Melewati ambang pantauan Rp100.000."} Sudah sesuai rencana?`, 100, "orange"));
  if (late) signals.push(reaction("late", "sleepy", "Sudah malam, nih", "Belanja jam segini... ngantuk nih. Semoga memang diperlukan.", 85, "blue"));
  if (repeated) signals.push(reaction("repeat", "celebrating", "Tempat langganan", `${transaction.merchant} lagi? Sudah muncul setidaknya tiga kali dalam 14 hari. Konsisten juga.`, 80, "purple"));
  if (isNew) signals.push(reaction("new-merchant", "curious", "Kenalan baru", `${transaction.merchant}: ini tempat baru ya? Belum ada merchant ini pada riwayat yang lebih lama dalam data tersedia.`, 65, "pink"));
  if (transaction.amount < 30000) signals.push(reaction("small", "calm", "Transaksi kecil", `Oke, ${rupiah(transaction.amount)}. Transaksi kecil; tetap perhatikan total belanja hari ini, ya.`, 50));
  else if (transaction.amount <= 100000) signals.push(reaction("medium", "attentive", "Ada pengeluaran nih", `${rupiah(transaction.amount)} di ${transaction.merchant}. Kita catat dan tetap pantau anggarannya.`, 45, "yellow"));
  if (!prior.some(item => jakartaDay(item.occurredAt) === jakartaDay(transaction.occurredAt))) {
    const h = hour(transaction.occurredAt);
    signals.push(reaction("first-day", "welcoming", "Pembukaan hari ini", h < 11 ? "Selamat pagi. Transaksi pertama hari ini sudah tercatat." : h < 18 ? "Siang-siang sudah ada transaksi. Ini yang pertama hari ini." : "Transaksi pertama malam ini. Kita catat dulu, ya.", 40));
  }
  const category = transaction.category === "other" ? inferCategory(transaction.merchant) : transaction.category;
  const categoryCopy: Record<TransactionCategory, [CharacterMood, string]> = {
    housing: ["alert", "Biaya tempat tinggal tercatat. Kebutuhan utama aman dulu."], ai: ["attentive", "Langganan AI tercatat. Pastikan benar-benar membantu kerja."], internet: ["attentive", "Internet tetap menyala. Ini bagian dari kebutuhan utama."], laundry: ["calm", "Pakaian bersih, pikiran lebih ringan."],
    food: ["celebrating", "Lagi lapar ya? Selamat makan."], transport: ["attentive", "Lagi jalan terus nih. Hati-hati di jalan."], shopping: ["attentive", "Belanja lagi... semoga sesuai kebutuhan."], bills: ["alert", "Tagihan tercatat. Cek tanggal jatuh temponya, ya."], entertainment: ["calm", "Saatnya refresh ya. Nikmati waktu santaimu."], other: ["attentive", "Ada pengeluaran baru nih. Kita catat dulu."],
    cafe: ["celebrating", "Nongkrong sebentar boleh, asal tetap sesuai alokasi."], "personal-care": ["calm", "Kebutuhan pribadi tercatat. Rawat diri secukupnya."],
  };
  signals.push(reaction("category", categoryCopy[category][0], "Catatan kategori", categoryCopy[category][1], 20));
  return signals.sort((a, b) => b.priority - a.priority);
}
export function getTransactionReaction(transaction: Transaction, recent: Transaction[], history = recent): CharacterReaction {
  return getTransactionSignals(transaction, recent, history)[0];
}
export function getSyncReaction(state: "start" | "complete" | "error", count = 0): CharacterReaction {
  if (state === "start") return reaction("sync-start", "syncing", "Lagi bawa email baru!", "Aku sedang mengambil catatan transaksi dari Gmail. Tunggu sebentar, ya.", 130, "blue");
  if (state === "error") return reaction("sync-error", "attentive", "Belum berhasil tersambung", "Sinkronisasi belum selesai. Coba periksa koneksi, otorisasi Gmail, dan database.", 130, "orange");
  return reaction("sync-complete", "celebrating", "Sinkronisasi selesai", count ? `Ada ${count} transaksi baru. Mari kita cek satu per satu!` : "Catatan sudah diperbarui. Belum ada transaksi baru pada sinkronisasi ini.", 95);
}
export function getBudgetReaction(spending: number, budget: number): CharacterReaction | null {
  if (!Number.isFinite(budget) || budget <= 0 || spending / budget < .8) return null;
  const percentage = Math.round(spending / budget * 100);
  return reaction("budget", "alert", percentage >= 100 ? "Anggaran sudah terpakai" : "Budget hampir habis", `${percentage}% dari anggaran pantauan sudah terpakai. ${percentage >= 100 ? "Mari evaluasi pengeluaran berikutnya." : `Sisa ${rupiah(Math.max(0, budget - spending))}. Hati-hati, ya.`}`, 105, "yellow");
}
export type Coverage = { start: string; through: string };
export function getCalendarReactions(transactions: Transaction[], now: Date, coverage?: Coverage): CharacterReaction[] {
  if (!coverage || !Number.isFinite(now.getTime())) return [];
  const today = jakartaDay(now), midnight = Date.parse(`${today}T00:00:00+07:00`);
  const coveredThrough = Date.parse(`${coverage.through}T00:00:00+07:00`);
  const coveredStart = Date.parse(`${coverage.start}T00:00:00+07:00`);
  // Completed days only; never infer a zero-spend day from a failed/partial sync.
  if (coveredThrough < midnight || coveredStart >= midnight) return [];
  const expenses = transactions.filter(item => !isIncoming(item) && Date.parse(item.occurredAt) < midnight);
  const signals: CharacterReaction[] = [];
  const yesterday = midnight - DAY;
  if (coveredStart <= yesterday && !expenses.some(item => Date.parse(item.occurredAt) >= yesterday)) signals.push(reaction("zero-day", "calm", "Sehari tanpa pengeluaran", "Kemarin tidak ada transaksi keluar pada email yang sudah tersinkron. Istirahat belanja dulu, ya.", 50));
  let streak = 0;
  for (let end = midnight; streak < 14 && coveredStart <= end - DAY; end -= DAY) {
    if (expenses.some(item => item.amount > 100000 && Date.parse(item.occurredAt) >= end - DAY && Date.parse(item.occurredAt) < end)) break;
    streak++;
  }
  const milestone = [14, 7, 3].find(n => streak >= n);
  if (milestone) signals.push(reaction("streak", "celebrating", `Streak ${milestone} hari`, `${milestone} hari tanpa transaksi di atas Rp100.000 dalam email terpantau. Bagus! Tetap perhatikan total pengeluaran juga, ya.`, 70));
  if (streak === 0 && coveredStart <= midnight - 4 * DAY) {
    const before = expenses.filter(item => Date.parse(item.occurredAt) >= midnight - 4 * DAY && Date.parse(item.occurredAt) < yesterday);
    if (!before.some(item => item.amount > 100000)) signals.push(reaction("streak-broken", "attentive", "Mulai lagi, yuk", "Streak tanpa transaksi besar terputus kemarin. Kita mulai lagi; transaksi besar belum tentu pemborosan.", 60));
  }
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "short" }).format(now);
  const weeklyWindow = (weekday === "Sun" && hour(now) >= 18) || (weekday === "Mon" && hour(now) < 12);
  if (weeklyWindow && coveredStart <= midnight - 14 * DAY) {
    const sum = (start: number, end: number) => expenses.filter(item => Date.parse(item.occurredAt) >= start && Date.parse(item.occurredAt) < end).reduce((n, item) => n + item.amount, 0);
    const current = sum(midnight - 7 * DAY, midnight), previous = sum(midnight - 14 * DAY, midnight - 7 * DAY);
    const ratio = previous ? current / previous : current ? Infinity : 1;
    signals.push(reaction("weekly", ratio < .85 ? "celebrating" : ratio > 1.15 ? "attentive" : "calm", "Ringkasan tujuh hari", `${rupiah(current)} dalam tujuh hari penuh terakhir, dibanding ${rupiah(previous)} pada tujuh hari sebelumnya. ${ratio < .85 ? "Pengeluaran turun. Good job!" : ratio > 1.15 ? "Pengeluaran naik. Mari lihat rinciannya." : "Pengeluaran cukup stabil."}`, 75));
  }
  return signals.sort((a, b) => b.priority - a.priority);
}
