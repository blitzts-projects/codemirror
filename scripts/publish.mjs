#!/usr/bin/env node
/**
 * Publish @blitzts/* packages in dependency order.
 * Dry-run by default; pass --run to actually publish.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGES = path.join(ROOT, "packages");
const run = process.argv.includes("--run");

const pkgs = new Map();
for (const d of fs.readdirSync(PACKAGES)) {
  const f = path.join(PACKAGES, d, "package.json");
  if (!fs.existsSync(f)) continue;
  const pkg = JSON.parse(fs.readFileSync(f, "utf8"));
  pkgs.set(pkg.name, { dir: d, pkg });
}

// Topological sort by internal dependencies.
const order = [];
const visiting = new Set();
const done = new Set();
function visit(name) {
  if (done.has(name)) return;
  if (visiting.has(name)) throw new Error(`dependency cycle at ${name}`);
  visiting.add(name);
  const entry = pkgs.get(name);
  for (const dep of Object.keys(entry?.pkg.dependencies || {})) {
    if (pkgs.has(dep)) visit(dep);
  }
  visiting.delete(name);
  done.add(name);
  order.push(name);
}
for (const name of [...pkgs.keys()].sort()) visit(name);

console.log(`publish order (${order.length} packages), mode: ${run ? "LIVE" : "dry-run"}`);
for (const name of order) {
  const args = ["--filter", name, "publish", "--access", "public", "--no-git-checks"];
  if (run) {
    const r = spawnSync("pnpm", args, { cwd: ROOT, stdio: "inherit" });
    if (r.status !== 0) { console.error(`publish failed: ${name}`); process.exit(1); }
  } else {
    console.log("  pnpm " + args.join(" "));
  }
}
