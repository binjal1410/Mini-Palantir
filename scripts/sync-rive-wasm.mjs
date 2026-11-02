import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
fs.mkdirSync(path.join(root, "public"), { recursive: true });
fs.copyFileSync(path.join(root, "node_modules/@rive-app/canvas/rive.wasm"), path.join(root, "public/rive.wasm"));
