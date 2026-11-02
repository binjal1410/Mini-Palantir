import { isSameOrigin } from "@/lib/request-origin";
import { runFinanceScript } from "@/lib/finance-server";

let syncing = false;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  }
  if (syncing) return Response.json({ error: "Sinkronisasi sedang berjalan." }, { status: 409 });
  syncing = true;
  try {
    let known = new Set<string>();
    try {
      const before = await runFinanceScript("finance_bridge.py");
      known = new Set(JSON.parse(before.stdout).transactions.map((item: { id: string }) => item.id));
    } catch {
      // A first sync may need to create the table. The ingestor still reports
      // authentication/connection failures through its nonzero exit status.
    }
    await runFinanceScript("ingestor_gmail.py");
    const after = await runFinanceScript("finance_bridge.py");
    const newTransactionIds = JSON.parse(after.stdout).transactions
      .filter((item: { id: string }) => !known.has(item.id))
      .map((item: { id: string }) => item.id);
    return Response.json({ message: "Sinkronisasi Gmail selesai.", newTransactionIds });
  } catch {
    return Response.json({ error: "Sinkronisasi gagal atau melewati batas waktu. Periksa otorisasi Gmail dan database di server." }, { status: 503 });
  } finally {
    syncing = false;
  }
}
