#!/usr/bin/env node
/**
 * Migrate the local node_modules CodeMirror / Lezer / Replit-Vim packages into
 * this @blitzts pnpm workspace, inlining every historical pnpm patch and every
 * ScriptC equivalence rewrite directly into the copied source files.
 *
 * Usage:
 *   node scripts/migrate.mjs [--dry-run] [--source <pnpm-store>] [--openidea <dir>]
 *
 * Default source is the OpenIDEA checkout next to this repository.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PATCHES } from "./sc-patches.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    source: "/workspace/openidea/node_modules/.pnpm",
    openidea: "/workspace/openidea",
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--source") opts.source = path.resolve(argv[++i]);
    else if (a === "--openidea") opts.openidea = path.resolve(argv[++i]);
    else throw new Error(`Unknown option: ${a}`);
  }
  return opts;
}

/** @blitzts scoped name for an upstream package. */
export function mapName(orig) {
  if (orig.startsWith("@codemirror/")) return "@blitzts/" + orig.replace("@codemirror/", "codemirror-");
  if (orig.startsWith("@lezer/")) return "@blitzts/" + orig.replace("@lezer/", "lezer-");
  if (orig === "@replit/codemirror-vim") return "@blitzts/codemirror-vim";
  if (orig === "@replit/codemirror-vim-core") return "@blitzts/codemirror-vim-core";
  return null;
}

function dirName(mapped) {
  return mapped.replace(/^@blitzts\//, "");
}

/** Parse the patchedDependencies block of pnpm-workspace.yaml. */
function parsePatchedDependencies(yamlPath) {
  const map = new Map();
  if (!fs.existsSync(yamlPath)) return map;
  let inBlock = false;
  for (const line of fs.readFileSync(yamlPath, "utf8").split(/\r?\n/)) {
    if (/^patchedDependencies:\s*$/.test(line)) { inBlock = true; continue; }
    if (inBlock && /^\S/.test(line)) { inBlock = false; continue; }
    if (!inBlock) continue;
    const m = line.match(/^\s+"([^"]+)":\s*(\S+)\s*$/);
    if (m) map.set(m[1], m[2]);
  }
  return map;
}

function findPatch(origName, version, patchedDeps, openideaDir) {
  for (const [spec, rel] of patchedDeps) {
    const at = spec.lastIndexOf("@");
    const name = at > 0 ? spec.slice(0, at) : spec;
    const ver = at > 0 ? spec.slice(at + 1) : "";
    if (name !== origName) continue;
    if (ver && ver !== version) continue;
    return { spec, file: path.resolve(openideaDir, rel), rel };
  }
  return null;
}

/** Discover upstream packages from the pnpm virtual store. */
function discover(source) {
  const out = new Map();
  if (!fs.existsSync(source)) throw new Error(`pnpm store not found: ${source}`);
  for (const entry of fs.readdirSync(source)) {
    const m = entry.match(/^(@codemirror|@lezer|@replit)\+([^@]+)@(\d[^_]*)/);
    if (!m) continue;
    const [, scope, name, ver] = m;
    const pkgDir = path.join(source, entry, "node_modules", scope, name);
    const pj = path.join(pkgDir, "package.json");
    if (!fs.existsSync(pj)) continue;
    const pkg = JSON.parse(fs.readFileSync(pj, "utf8"));
    const mapped = mapName(pkg.name);
    if (!mapped) continue;
    const key = `${pkg.name}@${pkg.version}`;
    if (out.has(key)) continue;
    out.set(key, { origName: pkg.name, version: pkg.version, src: pkgDir, mapped, dir: dirName(mapped), pkg });
  }
  return out;
}

/** True when every `+` line from the historical patch is already in the copied files. */
function patchInlined(pkgDir, patchFile) {
  const lines = fs.readFileSync(patchFile, "utf8").split(/\r?\n/);
  const groups = [];
  let cur = null;
  for (const l of lines) {
    const m = l.match(/^--- (?:a\/)?(.+)$/);
    if (m) { cur = { file: m[1].trim(), plus: [] }; groups.push(cur); continue; }
    if (cur && l.startsWith("+") && !l.startsWith("+++")) cur.plus.push(l.slice(1).trim());
  }
  const missing = [];
  const absent = [];
  let checked = 0;
  for (const g of groups) {
    const p = path.join(pkgDir, g.file);
    if (!fs.existsSync(p)) { absent.push(g.file); continue; }
    const body = fs.readFileSync(p, "utf8");
    for (const l of g.plus) {
      if (!l) continue;
      checked++;
      if (!body.includes(l)) missing.push(`${g.file}: ${l}`);
    }
  }
  return { ok: checked > 0 && missing.length === 0, missing, absent };
}

function applyPnpmPatch(pkgDir, patchFile, rejectFile, postHook) {
  const before = patchInlined(pkgDir, patchFile);
  if (before.ok) {
    const sc = postHook ? postHook() : null;
    return { ok: sc ? sc.drift.length === 0 : true, already: true, detail: "already inlined", absent: before.absent, sc };
  }
  const r = spawnSync("patch", ["-p1", "--forward", "-N", "--batch", "-i", patchFile, "-r", rejectFile], {
    cwd: pkgDir,
    encoding: "utf8",
  });
  const sc = postHook ? postHook() : null;
  const after = patchInlined(pkgDir, patchFile);
  if (after.ok && (!sc || sc.drift.length === 0)) {
    return { ok: true, already: false, detail: "applied", absent: after.absent, sc };
  }
  const rejected = fs.existsSync(rejectFile) ? fs.readFileSync(rejectFile, "utf8").trim() : "";
  return {
    ok: false,
    detail: `${rejected.split(/\r?\n/)[0]} | missing: ${after.missing.slice(0, 2).join(" / ")} | drift: ${sc?.drift?.join(" / ") || ""}`,
    absent: after.absent,
    sc,
  };
}

function applyScRewrites(pkgDir, origName, dryRun) {
  const rules = PATCHES.filter((p) => p.pkg === origName);
  const cache = new Map();
  const read = (file) => {
    if (!cache.has(file)) cache.set(file, fs.readFileSync(path.join(pkgDir, file), "utf8"));
    return cache.get(file);
  };
  let applied = 0;
  let already = 0;
  const drift = [];
  for (const rule of rules) {
    const target = path.join(pkgDir, rule.file);
    if (!fs.existsSync(target)) { drift.push(`${rule.file}: missing`); continue; }
    let text = read(rule.file);
    if (!text.includes(rule.find)) {
      if (text.includes(rule.replace)) already++;
      else drift.push(`${rule.file}: find not matched (${rule.why})`);
      continue;
    }
    const count = text.split(rule.find).length - 1;
    if (count !== 1) drift.push(`${rule.file}: expected 1 match, got ${count}`);
    text = text.replace(rule.find, rule.replace);
    cache.set(rule.file, text);
    if (!dryRun) fs.writeFileSync(target, text);
    applied++;
  }
  return { total: rules.length, applied, already, drift };
}

const opts = parseArgs(process.argv);
const patchesDir = path.join(opts.openidea, "patches");
const patchedDeps = parsePatchedDependencies(path.join(opts.openidea, "pnpm-workspace.yaml"));
const packages = discover(opts.source);
const origToMapped = new Map([...packages.values()].map((p) => [p.origName, p.mapped]));

const report = [];
for (const item of [...packages.values()].sort((a, b) => a.dir.localeCompare(b.dir))) {
  const dst = path.join(ROOT, "packages", item.dir);
  const patch = findPatch(item.origName, item.version, patchedDeps, opts.openidea);
  const rec = {
    dir: item.dir,
    upstream: `${item.origName}@${item.version}`,
    mapped: item.mapped,
    patch: patch ? patch.rel : null,
    patchResult: null,
    sc: null,
  };
  if (!opts.dryRun) {
    fs.rmSync(dst, { recursive: true, force: true });
    fs.cpSync(item.src, dst, {
      recursive: true,
      dereference: true,
      filter: (p) => !/[\\/]node_modules$|[\\/]\.git$|[\\/]\.upstream-ok$/.test(p),
    });
    const runSc = () => applyScRewrites(dst, item.origName, false);
    if (patch) {
      rec.patchResult = applyPnpmPatch(dst, patch.file, path.join(ROOT, `.reject-${item.dir}`), runSc);
      rec.sc = rec.patchResult.sc;
    } else {
      rec.sc = runSc();
    }
    const pkg = JSON.parse(fs.readFileSync(path.join(dst, "package.json"), "utf8"));
    for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
      if (!pkg[field]) continue;
      for (const dep of Object.keys(pkg[field])) {
        const mapped = origToMapped.get(dep);
        if (!mapped) continue;
        delete pkg[field][dep];
        pkg[field][mapped] = "workspace:*";
      }
    }
    pkg.name = item.mapped;
    pkg.publishConfig = { access: "public" };
    // Upstream prepare scripts invoke @codemirror/buildhelper, which would
    // overwrite the inlined dist files; ship the inlined sources as-is.
    delete pkg.scripts;
    delete pkg.devDependencies;
    pkg.blitzts = {
      upstream: item.origName,
      upstreamVersion: item.version,
      inlinedPatch: patch ? patch.rel : null,
      scEquivalenceRewrites: (rec.sc?.applied || 0) + (rec.sc?.already || 0),
    };
    fs.writeFileSync(path.join(dst, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  } else {
    rec.sc = applyScRewrites(item.src, item.origName, true);
  }
  report.push(rec);
}

if (!opts.dryRun) {
  const tsify = spawnSync("node", [path.join(ROOT, "tools/tsify/cli.mjs")], { cwd: ROOT, encoding: "utf8" });
  if (tsify.status !== 0) throw new Error(`tsify failed: ${tsify.stderr || tsify.stdout}`);
  console.log(tsify.stdout.trim());
}

console.log(`packages: ${report.length}, patched: ${report.filter((r) => r.patch).length}, dryRun: ${opts.dryRun}`);
console.log("SC equivalence rewrites: " + report.reduce((n, r) => n + (r.sc?.total || 0), 0));
for (const r of report) {
  if (r.patchResult && !r.patchResult.ok) console.log(`  PATCH-FAIL ${r.dir}: ${r.patchResult.detail}`);
  if (r.sc?.drift?.length) console.log(`  DRIFT ${r.dir}: ${r.sc.drift.join("; ")}`);
}
fs.writeFileSync(path.join(ROOT, "migration-report.json"), JSON.stringify(report, null, 2) + "\n");
