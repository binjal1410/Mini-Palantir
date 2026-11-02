import { runFinanceScript } from "@/lib/finance-server";
import { inferCategory, type Transaction } from "@/lib/reaction-engine";


export async function GET(request: Request) {
  void request.url;
  try {
    const { stdout } = await runFinanceScript("finance_bridge.py");
    const data = JSON.parse(stdout);
    data.transactions = data.transactions.map((item: Transaction) => ({ ...item, category: inferCategory(item.merchant) }));
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Tidak dapat memuat transaksi. Periksa PostgreSQL dan konfigurasi database di server." }, { status: 503 });
  }
}
