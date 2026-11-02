import { readNeonTransactions } from "@/lib/neon";
import { inferCategory, type Transaction } from "@/lib/reaction-engine";


export async function GET(request: Request) {
  void request.url;
  try {
    const transactions = (await readNeonTransactions()).map((item: Transaction) => ({ ...item, category: inferCategory(item.merchant) }));
    const data = { transactions, coverage: null };
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Tidak dapat memuat transaksi. Periksa PostgreSQL dan konfigurasi database di server." }, { status: 503 });
  }
}
