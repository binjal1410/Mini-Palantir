import "server-only";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execute = promisify(execFile);
const root = path.resolve(process.cwd(), "..");
const localPython = path.join(root, "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const python = process.env.MINI_PALANTIR_PYTHON || (existsSync(localPython) ? localPython : "python");

export async function runFinanceScript(script: "finance_bridge.py" | "ingestor_gmail.py") {
  return execute(python, [path.join(root, script)], {
    cwd: root, timeout: script === "finance_bridge.py" ? 15000 : 600000,
    maxBuffer: 8 * 1024 * 1024, windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: "utf-8" },
  });
}
