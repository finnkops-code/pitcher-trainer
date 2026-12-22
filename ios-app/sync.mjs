// Kopieert de web-app uit de hoofdmap naar www/, zonder Google Apps Script en servicewerker.
import { cpSync, mkdirSync, rmSync, readdirSync } from "node:fs";
const skip = new Set(["sw.js", "google-backup.gs", "README.md"]);
rmSync("www", { recursive: true, force: true }); mkdirSync("www");
for (const f of readdirSync("..")) if (/\.(html|js|webmanifest|png|woff2)$/.test(f) && !skip.has(f)) cpSync("../" + f, "www/" + f);
console.log("www/ bijgewerkt");
