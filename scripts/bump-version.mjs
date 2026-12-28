#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const nextVersion = process.argv[2]?.trim().replace(/^v/i, "");
if (!nextVersion || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(nextVersion)) {
  console.error("Usage: npm run bump <version>   (example: npm run bump 0.1.1)");
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function updateJson(relPath, updater) {
  const full = path.join(root, relPath);
  const data = JSON.parse(fs.readFileSync(full, "utf8"));
  updater(data);
  fs.writeFileSync(full, JSON.stringify(data, null, 2) + "\n", "utf8");
  console.log(`Updated ${relPath} -> ${nextVersion}`);
}

// 1. package.json
updateJson("package.json", (pkg) => {
  pkg.version = nextVersion;
});

// 2. package-lock.json
const lockPath = path.join(root, "package-lock.json");
if (fs.existsSync(lockPath)) {
  updateJson("package-lock.json", (lock) => {
    lock.version = nextVersion;
    if (lock.packages?.[""]) {
      lock.packages[""].version = nextVersion;
    }
  });
}

// 3. src-tauri/tauri.conf.json
updateJson("src-tauri/tauri.conf.json", (conf) => {
  conf.version = nextVersion;
});

// 4. src-tauri/Cargo.toml
const cargoPath = path.join(root, "src-tauri/Cargo.toml");
const cargoRaw = fs.readFileSync(cargoPath, "utf8");
const updatedCargo = cargoRaw.replace(
  /(\[package\][\s\S]*?\nversion\s*=\s*")[^"]+(")/,
  `$1${nextVersion}$2`,
);
if (updatedCargo === cargoRaw) {
  console.error("Failed to update version in src-tauri/Cargo.toml");
  process.exit(1);
}
fs.writeFileSync(cargoPath, updatedCargo, "utf8");
console.log(`Updated src-tauri/Cargo.toml -> ${nextVersion}`);

console.log(`\nDone! Suggested next steps when ready to release v${nextVersion}:`);
console.log(`  git add -A && git commit -m "chore: release v${nextVersion}"`);
console.log(`  git tag -a v${nextVersion} -m "Release DewShed v${nextVersion}"`);
console.log(`  git push origin main v${nextVersion}`);
