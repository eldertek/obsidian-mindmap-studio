import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

// 1. Run production esbuild bundle
execFileSync(process.execPath, [path.join(rootDir, "esbuild.config.mjs"), "production"], {
  cwd: rootDir,
  stdio: "inherit"
});

const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "manifest.json"), "utf8"));
const version = manifest.version;
const zipName = `obsidian-mindmap-studio-${version}.zip`;
const zipPath = path.join(distDir, zipName);

fs.mkdirSync(distDir, { recursive: true });

const releaseFiles = [
  "manifest.json",
  "versions.json",
  "main.js",
  "styles.css",
  "LICENSE",
  "NOTICE",
  "README.md"
];

for (const rel of releaseFiles) {
  const full = path.join(rootDir, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required release file: ${rel}`);
  }
}

// 2. Build deterministic ZIP archive via Python stdlib zipfile (fixed timestamp 2026-11-29 00:00:00)
const pyScript = `
import os, sys, zipfile
root_dir, zip_path = sys.argv[1], sys.argv[2]
files = ${JSON.stringify(releaseFiles)}
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for rel in sorted(files):
        src = os.path.join(root_dir, rel)
        data = open(src, "rb").read()
        info = zipfile.ZipInfo(filename=rel, date_time=(2026, 11, 29, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        zf.writestr(info, data)
`;

execFileSync("python", ["-X", "utf8", "-c", pyScript, rootDir, zipPath], {
  cwd: rootDir,
  stdio: "inherit"
});

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

const zipSha = sha256File(zipPath);
const mainSha = sha256File(path.join(rootDir, "main.js"));
const manifestSha = sha256File(path.join(rootDir, "manifest.json"));
const stylesSha = sha256File(path.join(rootDir, "styles.css"));
const sumsContent = [
  `${mainSha}  main.js`,
  `${manifestSha}  manifest.json`,
  `${stylesSha}  styles.css`,
  `${zipSha}  ${zipName}`
].join("\n") + "\n";
const sumsPath = path.join(distDir, "SHA256SUMS.txt");
fs.writeFileSync(sumsPath, sumsContent, "utf8");

console.log(`Packaged ${zipPath} (${fs.statSync(zipPath).size} bytes)`);
console.log(sumsContent.trim());
