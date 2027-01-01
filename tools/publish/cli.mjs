#!/usr/bin/env node
/**
 * Publish CLI for the @blitzts CodeMirror / Lezer / Vim workspace.
 *
 * Mirrors tools/publish/cli.mjs in the other @blitzts native packages:
 * stage each workspace package into dist/npm/<pkg>, replace workspace:* with
 * concrete versions, then publish with the npm CLI in dependency order.
 *
 * Usage:
 *   node tools/publish/cli.mjs --pack
 *   node tools/publish/cli.mjs --scope @blitzts --access public --publish --yes
 *   node tools/publish/cli.mjs --registry https://registry.npmjs.org/ --publish --yes
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { npmPublish, normalizeScope, parsePublishArgs } from "./npm-utils.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PACKAGES = path.join(ROOT, "packages");
const OUT = path.join(ROOT, "dist/npm");

function parseArgs(argv) {
  return parsePublishArgs(argv, {
    version: "",
    registry: "https://registry.npmjs.org/",
    tag: "latest",
    access: "public",
  });
}

function loadWorkspace() {
  const pkgs = new Map();
  for (const d of fs.readdirSync(PACKAGES)) {
    const pj = path.join(PACKAGES, d, "package.json");
    if (!fs.existsSync(pj)) continue;
    const pkg = JSON.parse(fs.readFileSync(pj, "utf8"));
    pkgs.set(pkg.name, { dir: d, pkg });
  }
  return pkgs;
}

function topoOrder(pkgs) {
  const order = [];
  const visiting = new Set();
  const done = new Set();
  function visit(name) {
    if (done.has(name)) return;
    if (visiting.has(name)) throw new Error(`dependency cycle at ${name}`);
    visiting.add(name);
    for (const dep of Object.keys(pkgs.get(name)?.pkg.dependencies || {})) {
      if (pkgs.has(dep)) visit(dep);
    }
    visiting.delete(name);
    done.add(name);
    order.push(name);
  }
  for (const name of [...pkgs.keys()].sort()) visit(name);
  return order;
}

function stage(pkgs, name, scope) {
  const entry = pkgs.get(name);
  const dst = path.join(OUT, entry.dir);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(path.join(PACKAGES, entry.dir), dst, {
    recursive: true,
    dereference: true,
    filter: (p) => !/[\\/]node_modules$|[\\/]\.git$/.test(p),
  });
  const pkg = JSON.parse(fs.readFileSync(path.join(dst, "package.json"), "utf8"));
  if (scope && !pkg.name.startsWith(scope + "/")) {
    pkg.name = scope + "/" + pkg.name.replace(/^@[^/]+\//, "");
  }
  for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
    if (!pkg[field]) continue;
    for (const [dep, range] of Object.entries(pkg[field])) {
      if (range !== "workspace:*" || !pkgs.has(dep)) continue;
      const target = pkgs.get(dep).pkg;
      pkg[field][dep] = target.version;
    }
  }
  pkg.publishConfig = { ...(pkg.publishConfig || {}), access: "public" };
  fs.writeFileSync(path.join(dst, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  return { dir: dst, pkg };
}

function main() {
  const args = parseArgs(process.argv);
  const scope = normalizeScope(args.scope);
  const pkgs = loadWorkspace();
  const order = topoOrder(pkgs);

  if (args.publish) {
    const r = spawnSync("npm", ["whoami", "--registry", args.registry], { encoding: "utf8" });
    const who = (r.stdout || "").trim();
    if (r.status !== 0 || !who) {
      console.error(`Not logged in to ${args.registry}; run "npm login --registry ${args.registry}" or set NPM_TOKEN.`);
      process.exit(1);
    }
    console.log(`npm identity: ${who} @ ${args.registry}`);
  }

  console.log(`staging ${order.length} packages (scope ${scope || "(as-is)"}, mode ${args.publish ? "PUBLISH" : args.pack ? "PACK" : "STAGE"})`);
  fs.mkdirSync(OUT, { recursive: true });
  let failed = 0;
  for (const name of order) {
    const { dir, pkg } = stage(pkgs, name, scope);
    if (args.publish || args.pack) {
      if (!npmPublish(dir, pkg.name, args)) failed++;
    } else {
      console.log(`  staged ${pkg.name}@${pkg.version} -> ${path.relative(ROOT, dir)}`);
    }
  }
  if (failed) {
    console.error(`\n${failed} package(s) failed.`);
    process.exitCode = 1;
  }
}

main();
