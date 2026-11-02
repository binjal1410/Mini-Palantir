import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import http from "node:http";
import { createRequire } from "node:module";
import ts from "typescript";
const nativeRequire = createRequire(import.meta.url);
function load(name, environment = process.env) {
  const source = fs.readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true } }).outputText;
  const loaded = { exports: {} };
  vm.runInNewContext(code, { module: loaded, exports: loaded.exports, process: { env: environment, cwd: () => process.cwd() }, Buffer, URL, fetch, Response, AbortSignal, require: id => id === "server-only" ? {} : nativeRequire(id) });
  return loaded.exports;
}
test("origin check permits the browser's Host despite internal localhost URL and rejects other sites", () => {
  const { isSameOrigin } = load("request-origin");
  const request = origin => new Request("http://localhost:3000/api/workspace", { headers: { Host: "127.0.0.1:3000", ...(origin ? { Origin: origin } : {}) } });
  assert.equal(isSameOrigin(request("http://127.0.0.1:3000")), true);
  assert.equal(isSameOrigin(request("https://other.example")), false);
  assert.equal(isSameOrigin(request("http://127.0.0.1:9999")), false);
  assert.equal(isSameOrigin(request()), false);
});
test("AI credentials are encrypted, hidden by status response, and real transport supports compatible/Gemini shapes", async () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "watcher-ai-test-"));
  const ai = load("ai-server", { ...process.env, FINANCE_AI_CONFIG_DIR: temporary });
  const received = [];
  const server = http.createServer(async (request, response) => {
    let body = ""; for await (const chunk of request) body += chunk;
    const data = JSON.parse(body); received.push({ url: request.url, headers: request.headers, data });
    response.setHeader("Content-Type", "application/json");
    if (request.url.startsWith("/reject")) { response.statusCode = 401; response.end(JSON.stringify({ error: "unit-test-key" })); }
    else if (request.url.includes(":generateContent")) response.end(JSON.stringify({ candidates: [{ content: { parts: [{ thought: true, text: "private reasoning" }, { text: "Jawaban Gemini uji" }] } }] }));
    else response.end(JSON.stringify({ choices: [{ message: { content: "Jawaban kompatibel uji" } }] }));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await ai.readAIConfig()).apiKey, "");
    const status = await ai.saveAIConfig({ provider: "compatible", baseUrl, model: "test-model", apiKey: "unit-test-key" });
    assert.equal(status.configured, true); assert.equal(status.hasKey, true); assert.equal(Object.hasOwn(status, "apiKey"), false);
    assert.ok(!fs.readFileSync(path.join(temporary, "ai-config.json"), "utf8").includes("unit-test-key"));
    const config = await ai.readAIConfig(); assert.equal(config.apiKey, "unit-test-key");
    assert.equal(await ai.generateAI(config, "Use only supplied data.", "Halo", [{ role: "user", content: "Sebelumnya" }]), "Jawaban kompatibel uji");
    assert.equal(received[0].headers.authorization, "Bearer unit-test-key"); assert.equal(received[0].data.messages.at(-1).content, "Halo");
    assert.equal(await ai.generateAI({ ...config, provider: "gemini", baseUrl: baseUrl + "/v1beta" }, "Data only", "Halo"), "Jawaban Gemini uji");
    assert.equal(received[1].headers["x-goog-api-key"], "unit-test-key"); assert.equal(received[1].url, "/v1beta/models/test-model:generateContent");
    await assert.rejects(ai.generateAI({ ...config, baseUrl: baseUrl + "/reject" }, "Data", "Halo"), error => !error.message.includes("unit-test-key") && /menolak akses/.test(error.message));
    assert.throws(() => ai.validateAIConfig({ ...config, baseUrl: "http://remote.example/v1" }));
    assert.throws(() => ai.validateAIConfig({ ...config, baseUrl: "https://user:password@example.com" }));
  } finally {
    await new Promise(resolve => server.close(resolve));
    const resolved = fs.realpathSync(temporary), tempRoot = fs.realpathSync(os.tmpdir());
    assert.ok(resolved.startsWith(tempRoot + path.sep) && path.basename(resolved).startsWith("watcher-ai-test-"));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});
