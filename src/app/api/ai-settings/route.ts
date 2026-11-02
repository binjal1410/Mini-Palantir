import { isSameOrigin } from "@/lib/request-origin";
import { generateAI, publicAIConfig, readAIConfig, saveAIConfig } from "@/lib/ai-server";

export async function GET(request: Request) {
  void request.url;
  try { return Response.json(publicAIConfig(await readAIConfig()), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "Konfigurasi AI belum dapat dibaca." }, { status: 503 }); }
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  try {
    const body = await request.json(), existing = await readAIConfig();
    if (body.action === "test") { await generateAI(existing, "Balas singkat dalam bahasa Indonesia.", "Balas: Koneksi berhasil."); return Response.json({ message: "Provider terhubung dan berhasil menghasilkan jawaban." }); }
    const config = { provider: body.provider, baseUrl: body.baseUrl, model: body.model, apiKey: body.clearKey ? "" : body.apiKey || existing.apiKey };
    return Response.json(await saveAIConfig(config));
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Pengaturan AI belum tersimpan." }, { status: 400 }); }
}
