import { isSameOrigin } from "@/lib/request-origin";
import { workspaceCommand } from "@/lib/workspace-server";
import { categoryNames, merchantKey, type WorkspaceRecord } from "@/lib/workspace";

function validate(kind: string, data: Record<string, unknown>): boolean {
  const text = (key: string, max = 8000) => typeof data[key] === "string" && (data[key] as string).length <= max;
  const numeric = (key: string, zero = true) => typeof data[key] === "number" && Number.isFinite(data[key]) && (data[key] as number) >= (zero ? 0 : 1) && (data[key] as number) <= 1e15;
  const date = (key: string, month = false) => text(key, 10) && (month ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}-\d{2}-\d{2}$/).test(data[key] as string);
  const tags = () => Array.isArray(data.tags) && data.tags.length <= 12 && data.tags.every(item => typeof item === "string" && item.length <= 50);
  const category = () => typeof data.category === "string" && Object.hasOwn(categoryNames, data.category);
  switch (kind) {
    case "annotation": return text("note") && tags() && (data.category === undefined || category()) && typeof data.reviewed === "boolean";
    case "merchant-rule": return category();
    case "journal": return text("title", 150) && text("text") && date("date") && tags();
    case "budget": return date("month", true) && (data.category === "all" || category()) && numeric("limit", false);
    case "goal": return text("name", 100) && Boolean((data.name as string).trim()) && numeric("target", false) && numeric("saved") && date("deadline");
    case "cash": return (data.openingBalance === null || (typeof data.openingBalance === "number" && Number.isFinite(data.openingBalance) && Math.abs(data.openingBalance) <= 1e15)) && date("asOf");
    case "recurring": return data.status === "confirmed" || data.status === "ignored";
    default: return false;
  }
}
export async function GET(request: Request) {
  void request.url;
  try { return Response.json(await workspaceCommand({ action: "read" }), { headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "Catatan dan rencana belum dapat dimuat dari database." }, { status: 503 }); }
}
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.id !== "string" || !body.id.length || body.id.length > 300 || !body.data || !validate(body.kind, body.data)) return Response.json({ error: "Periksa isian yang ditandai. Format data tidak valid." }, { status: 400 });
    const learnMerchant = typeof body.learnMerchant === "string" && body.learnMerchant.length <= 300 ? merchantKey(body.learnMerchant) : undefined;
    return Response.json(await workspaceCommand({ action: "upsert", kind: body.kind, id: body.id, data: body.data, learnMerchant }));
  } catch { return Response.json({ error: "Perubahan belum tersimpan. Coba lagi." }, { status: 503 }); }
}
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Permintaan tidak diizinkan." }, { status: 403 });
  const { kind, id } = await request.json();
  if (!["annotation", "journal", "budget", "goal", "merchant-rule", "recurring"].includes(kind) || typeof id !== "string" || !id.length || id.length > 300) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  try { return Response.json(await workspaceCommand({ action: "delete", kind: kind as WorkspaceRecord["kind"], id })); }
  catch { return Response.json({ error: "Data belum terhapus." }, { status: 503 }); }
}
