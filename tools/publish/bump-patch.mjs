#!/usr/bin/env node
/**
 * Bump the patch version of every workspace package by one.
 * `blitzts.upstreamVersion` is left untouched so the upstream provenance stays
 * accurate; staged npm publishing resolves `workspace:*` to the new versions.
 *
 * Usage: node tools/publish/bump-patch.mjs [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PACKAGES = path.join(ROOT, "packages");
const dryRun = process.argv.includes("--dry-run");

let count = 0;
const changes = [];
for (const dir of fs.readdirSync(PACKAGES)) {
  const file = path.join(PACKAGES, dir, "package.json");
  if (!fs.existsSync(file)) continue;
  const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  const m = pkg.version.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) throw new Error(`${pkg.name}: unsupported version ${pkg.version}`);
  const next = `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;
  changes.push(`${pkg.name}: ${pkg.version} -> ${next}`);
  if (!dryRun) {
    pkg.version = next;
    fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  count++;
}
console.log(`bump-patch: ${count} packages${dryRun ? " (dry-run)" : ""}`);
if (dryRun) console.log(changes.slice(0, 8).join("\n"));
