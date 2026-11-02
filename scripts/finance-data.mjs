import { createRequire } from "node:module";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env");
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.dirname(web);
loadEnvConfig(web);
const local = path.join(root, "venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const python = process.env.MINI_PALANTIR_PYTHON || (existsSync(local) ? local : "python");
const options = { cwd: root, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8" } };
const check = String.raw`
import json, sys
import psycopg2
from ingestor_gmail import DB_PARAMS
from finance_bridge import read_transactions
try:
    with psycopg2.connect(**DB_PARAMS, connect_timeout=5) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema='public' AND table_name='financial_logs')")
            exists=cursor.fetchone()[0]
    if not exists:
        print(json.dumps({'database':'connected','table':'not_created','transactions':0}))
    else:
        rows=read_transactions()
        outgoing=[row for row in rows if row['direction']=='outgoing']
        incoming=[row for row in rows if row['direction']=='incoming']
        print(json.dumps({'database':'connected','transactions':len(rows),'outgoing_total':sum(abs(row['amount']) for row in outgoing),'incoming_total':sum(abs(row['amount']) for row in incoming),'latest':rows[0]['occurredAt'] if rows else None,'earliest':rows[-1]['occurredAt'] if rows else None}))
except psycopg2.Error as error:
    message=str(error).lower()
    status='missing_password' if 'no password supplied' in message else 'invalid_password' if 'password authentication failed' in message else 'database_missing' if 'does not exist' in message else 'connection_failed'
    print(json.dumps({'database':status}))
    sys.exit(1)
`;

async function report() {
  try {
    const result = await promisify(execFile)(python, ["-c", check], { ...options, timeout: 20000 });
    console.log(result.stdout.trim());
    return true;
  } catch (error) {
    console.log(error.stdout?.trim() || "Pemeriksaan database gagal.");
    return false;
  }
}

if (await report()) {
  if (process.argv[2] === "sync") {
    const child = spawn(python, ["-u", path.join(root, "ingestor_gmail.py")], options);
    let buffer = "", count = 0, failures = 0, diagnostic = "";
    child.stdout.on("data", chunk => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/); buffer = lines.pop();
      for (const line of lines) {
        if (line.startsWith("[OK]")) { count++; if (count % 25 === 0) console.log(`Diproses: ${count} transaksi`); }
        else if (line.startsWith("[WARN]")) failures++;
        else if (line.startsWith("Menemukan") || line.startsWith("Tidak ada") || line.startsWith("[WAIT]")) console.log(line);
      }
    });
    child.stderr.on("data", chunk => { diagnostic += chunk.toString(); });
    const code = await new Promise((resolve, reject) => { child.on("close", resolve); child.on("error", reject); });
    if (code !== 0) {
      console.error(diagnostic.includes("invalid_grant") ? "Gmail perlu otorisasi ulang." : "Sinkronisasi gagal. Periksa koneksi Gmail/database.");
      process.exitCode = 1;
    } else {
      console.log(`Sinkronisasi selesai: ${count} diproses, ${failures} email tidak terbaca.`);
      if (!await report()) process.exitCode = 1;
    }
  }
} else process.exitCode = 1;
