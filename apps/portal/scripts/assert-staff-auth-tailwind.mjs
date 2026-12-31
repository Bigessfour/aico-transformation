#!/usr/bin/env node
/**
 * Production regressions: staff-auth Tailwind utilities must appear in built CSS.
 * (Wrong @source paths silently drop feature-package classes from the bundle.)
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = join(portalRoot, "dist", "assets");

let cssFiles;
try {
  cssFiles = readdirSync(assetsDir).filter((name) => name.endsWith(".css"));
} catch {
  console.error("assert-staff-auth-tailwind: run `vite build` first — dist/assets missing");
  process.exit(1);
}

if (cssFiles.length === 0) {
  console.error("assert-staff-auth-tailwind: no CSS files in dist/assets");
  process.exit(1);
}

const css = cssFiles.map((name) => readFileSync(join(assetsDir, name), "utf8")).join("\n");

/** Class names from AuthPageShell / StaffAuthFlow that must survive Tailwind purge. */
const requiredSubstrings = [
  ".max-w-md",
  ".md\\:min-h-screen",
  ".bg-gray-50",
  ".dark\\:bg-gray-950",
  ".text-primary-600",
  ".dark\\:text-primary-400",
];

const missing = requiredSubstrings.filter((needle) => !css.includes(needle));
if (missing.length > 0) {
  console.error(
    "assert-staff-auth-tailwind: built CSS is missing staff-auth utilities:\n",
    missing.map((m) => `  - ${m}`).join("\n"),
  );
  process.exit(1);
}

console.log("assert-staff-auth-tailwind: staff-auth layout utilities present in production CSS");