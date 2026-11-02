import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { workspaceFromRecords, type WorkspaceRecord } from "./workspace";

export async function workspaceCommand(input: { action: "read" | "upsert" | "delete"; kind?: WorkspaceRecord["kind"]; id?: string; data?: Record<string, unknown>; learnMerchant?: string }) {
  const root = path.resolve(process.cwd(), "..");
  const local = path.join(root, "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const python = process.env.MINI_PALANTIR_PYTHON || (existsSync(local) ? local : "python");
  const result = await new Promise<{ records: WorkspaceRecord[] }>((resolve, reject) => {
    const child = spawn(python, [path.join(root, "workspace_store.py")], { cwd: root, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    let output = "";
    const timeout = setTimeout(() => { child.kill(); reject(new Error("Penyimpanan melewati batas waktu.")); }, 15000);
    child.stdout.on("data", chunk => { output += chunk; if (output.length > 4000000) child.kill(); });
    child.stderr.on("data", () => {});
    child.on("error", () => { clearTimeout(timeout); reject(new Error("Penyimpanan tidak tersedia.")); });
    child.on("close", code => {
      clearTimeout(timeout);
      try { const data = JSON.parse(output); if (code || data.error) reject(new Error(data.error || "Penyimpanan gagal.")); else resolve(data); }
      catch { reject(new Error("Penyimpanan tidak tersedia.")); }
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify(input));
  });
  return workspaceFromRecords(result.records);
}
