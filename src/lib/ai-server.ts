import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

export type AIConfig = { provider: "compatible" | "gemini"; baseUrl: string; model: string; apiKey: string };
const directory = () => process.env.FINANCE_AI_CONFIG_DIR || path.join(process.cwd(), ".data");
const defaults: AIConfig = { provider: "compatible", baseUrl: "https://api.openai.com/v1", model: "", apiKey: "" };
async function encryptionKey() {
  const dir = directory(); await fs.mkdir(dir, { recursive: true }); const file = path.join(dir, "ai-secret.key");
  try { await fs.writeFile(file, randomBytes(32), { flag: "wx", mode: 0o600 }); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error; }
  return fs.readFile(file);
}
export async function readAIConfig(): Promise<AIConfig> {
  try {
    const value = JSON.parse(await fs.readFile(path.join(directory(), "ai-config.json"), "utf8"));
    let apiKey = "";
    if (value.secret) { const decipher = createDecipheriv("aes-256-gcm", await encryptionKey(), Buffer.from(value.secret.iv, "hex")); decipher.setAuthTag(Buffer.from(value.secret.tag, "hex")); apiKey = Buffer.concat([decipher.update(Buffer.from(value.secret.data, "hex")), decipher.final()]).toString("utf8"); }
    return { provider: value.provider, baseUrl: value.baseUrl, model: value.model, apiKey };
  } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return defaults; throw new Error("Konfigurasi AI belum dapat dibaca."); }
}
export function validateAIConfig(input: AIConfig) {
  if (!["compatible", "gemini"].includes(input.provider) || typeof input.baseUrl !== "string" || typeof input.model !== "string" || input.model.length > 150 || /[\r\n]/.test(input.model) || typeof input.apiKey !== "string" || input.apiKey.length > 2000) throw new Error("Konfigurasi AI tidak valid.");
  const url = new URL(input.baseUrl);
  if (url.username || url.password || url.search || url.hash || !(url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)))) throw new Error("Gunakan endpoint HTTPS, atau HTTP localhost untuk model lokal.");
  return { ...input, baseUrl: input.baseUrl.replace(/\/+$/, ""), model: input.model.trim() };
}
export async function saveAIConfig(input: AIConfig) {
  const value = validateAIConfig(input), iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", await encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(value.apiKey, "utf8"), cipher.final()]);
  const stored = { provider: value.provider, baseUrl: value.baseUrl, model: value.model, secret: { iv: iv.toString("hex"), tag: cipher.getAuthTag().toString("hex"), data: data.toString("hex") } };
  const temporary = path.join(directory(), `ai-config-${randomBytes(6).toString("hex")}.tmp`);
  await fs.writeFile(temporary, JSON.stringify(stored), { mode: 0o600 }); await fs.rename(temporary, path.join(directory(), "ai-config.json"));
  return publicAIConfig(value);
}
export function publicAIConfig(config: AIConfig) { return { provider: config.provider, baseUrl: config.baseUrl, model: config.model, hasKey: Boolean(config.apiKey), configured: Boolean(config.model && (config.apiKey || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(config.baseUrl))) }; }
export async function generateAI(config: AIConfig, system: string, question: string, history: { role: "user" | "assistant"; content: string }[] = []): Promise<string> {
  if (!publicAIConfig(config).configured) throw new Error("API AI belum diisi. Buka Pengaturan untuk menghubungkan provider dan model.");
  let url: string, headers: Record<string, string>, body: Record<string, unknown>;
  if (config.provider === "gemini") {
    url = `${config.baseUrl}/models/${encodeURIComponent(config.model.replace(/^models\//, ""))}:generateContent`;
    headers = { "Content-Type": "application/json", "x-goog-api-key": config.apiKey };
    body = { systemInstruction: { parts: [{ text: system }] }, contents: [...history.map(message => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] })), { role: "user", parts: [{ text: question }] }] };
  } else {
    url = config.baseUrl.endsWith("/chat/completions") ? config.baseUrl : `${config.baseUrl}/chat/completions`;
    headers = { "Content-Type": "application/json", ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}) };
    body = { model: config.model, messages: [{ role: "system", content: system }, ...history, { role: "user", content: question }], stream: false };
  }
  let response: Response;
  try { response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(45000), redirect: "error", cache: "no-store" }); }
  catch { throw new Error("Provider AI belum dapat dijangkau atau melewati batas waktu. Periksa endpoint dan koneksi."); }
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "Provider menolak akses. Periksa API key dan izin model." : response.status === 429 ? "Batas penggunaan provider tercapai. Coba lagi nanti." : `Provider mengembalikan HTTP ${response.status}. Periksa model dan endpoint.`);
  const data = await response.json();
  const answer = config.provider === "gemini" ? data.candidates?.[0]?.content?.parts?.filter((part: { thought?: boolean }) => !part.thought).map((part: { text?: string }) => part.text ?? "").join("\n") : data.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) throw new Error("Provider tidak mengembalikan teks. Periksa model yang dipilih.");
  return answer.slice(0, 20000);
}
