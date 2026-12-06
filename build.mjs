import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, "dist");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const entry of fs.readdirSync(rootDir)) {
  if (entry.endsWith(".html") || entry === "content.json") {
    fs.cpSync(path.join(rootDir, entry), path.join(distDir, entry));
  }
}

for (const folder of ["css", "js"]) {
  const srcFolder = path.join(rootDir, folder);
  if (fs.existsSync(srcFolder)) {
    fs.cpSync(srcFolder, path.join(distDir, folder), { recursive: true });
  }
}

console.log("Built static assets into dist/ successfully.");
