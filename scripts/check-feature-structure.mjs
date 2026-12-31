#!/usr/bin/env node
/**
 * Verifies each features/<name>/ folder has README.md, feature.json, and tests/.
 */
import { readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const repoRoot = join(import.meta.dirname, "..");
const featuresDir = join(repoRoot, "features");

const required = ["README.md", "feature.json", "tests"];

function isFeatureDir(name, fullPath) {
  if (name === "README.md") return false;
  try {
    return statSync(fullPath).isDirectory();
  } catch {
    return false;
  }
}

let failed = false;
const dirs = readdirSync(featuresDir).filter((n) => isFeatureDir(n, join(featuresDir, n)));

if (dirs.length === 0) {
  console.error("No feature directories found under features/");
  process.exit(1);
}

for (const dir of dirs) {
  const base = join(featuresDir, dir);
  for (const file of required) {
    const p = join(base, file);
    if (!existsSync(p)) {
      console.error(`Missing ${p.replace(repoRoot + "/", "")}`);
      failed = true;
    }
  }
}

if (failed) {
  process.exit(1);
}

console.log(`Structure check passed for ${dirs.length} feature folder(s): ${dirs.join(", ")}`);