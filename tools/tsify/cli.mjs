#!/usr/bin/env node
/**
 * Convert every remaining JS package in this workspace into an uncompiled
 * TypeScript source package (`"scriptc": { "source": true }`), preserving all
 * inlined pnpm patches and ScriptC equivalence rewrites already applied to the
 * JS sources.
 *
 * Each shipped `<stem>.js` becomes `<stem>.ts` (JSDoc annotations stay intact),
 * relative specifiers are rewritten to `.ts`, CJS twins are dropped, and
 * `package.json` entry points/exports are pointed at `.ts`.
 *
 * Usage: node tools/tsify/cli.mjs [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PACKAGES = path.join(ROOT, "packages");
const dryRun = process.argv.includes("--dry-run");

const JS_RE = /\.(?:[cm]?js)$/;
const TS_RE = /\.tsx?$/;

/** Rewrite relative TS imports so they resolve inside the emitted .ts tree. */
function normalizeRelativeImports(code) {
  return code.replace(
    /((?:from\s+|import\s*\(?\s*)["'])(\.{1,2}\/[^"']+)(["'])/g,
    (all, pre, spec, post) => {
      if (/\.d\.[cm]?ts$/.test(spec)) return all;
      if (/\.tsx?$/.test(spec)) return pre + spec.replace(/\.tsx$/, ".ts") + post;
      if (/\.[a-zA-Z0-9]+$/.test(spec)) {
        return /\.(?:[cm]?js)$/.test(spec)
          ? pre + spec.replace(/\.(?:[cm]?js)$/, ".ts") + post : all;
      }
      return pre + spec + ".ts" + post;
    },
  );
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function toTsSpec(spec) {
  if (typeof spec !== "string") return spec;
  // Bare package names, absolute paths and URLs are not relative file specs.
  if (spec.startsWith("/") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(spec)) return spec;
  return JS_RE.test(spec) ? spec.replace(JS_RE, ".ts") : spec;
}

function rewriteExports(value) {
  if (typeof value === "string") return toTsSpec(value);
  if (Array.isArray(value)) return value.map(rewriteExports);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[toTsSpec(k)] = rewriteExports(v);
    return out;
  }
  return value;
}

const stats = { packages: 0, converted: 0, removed: 0 };

for (const dir of fs.readdirSync(PACKAGES)) {
  const pkgDir = path.join(PACKAGES, dir);
  const pjPath = path.join(pkgDir, "package.json");
  if (!fs.existsSync(pjPath)) continue;
  const pkg = JSON.parse(fs.readFileSync(pjPath, "utf8"));
  const files = walk(pkgDir);
  const byStem = new Map();
  for (const f of files) {
    if (!JS_RE.test(f)) continue;
    const stem = f.replace(JS_RE, "");
    const ext = path.extname(f);
    const cur = byStem.get(stem) || {};
    // Prefer ESM .js (or .mjs) over .cjs as the TS source.
    if (!cur.primary || (cur.primary.endsWith(".cjs") && ext !== ".cjs")) cur.primary = f;
    (cur.all ||= []).push(f);
    byStem.set(stem, cur);
  }
  if (byStem.size > 0) {
    let convertedHere = 0;
    for (const [stem, group] of byStem) {
      const ts = stem + ".ts";
      const hasTs = fs.existsSync(ts) || files.includes(ts);
      if (!hasTs) {
        let code = fs.readFileSync(group.primary, "utf8");
        if (group.primary.endsWith(".cjs")) {
          // lezer-generator CLI: only CJS-twin left, convert its three requires.
          code = code
            .replace('const {buildParserFile, GenError} = require("..")', 'import {buildParserFile, GenError} from ".."\nimport {writeFileSync, readFileSync} from "node:fs"')
            .replace('const {writeFileSync, readFileSync} = require("fs")\n', "");
        } else {
          code = normalizeRelativeImports(code);
        }
        if (!dryRun) fs.writeFileSync(ts, code);
        convertedHere++;
      }
      for (const f of group.all) {
        if (!dryRun) fs.rmSync(f, { force: true });
      }
      stats.removed += group.all.length;
    }
    stats.converted += convertedHere;
    stats.packages++;
  }

  for (const field of ["main", "module"]) {
    if (typeof pkg[field] === "string") pkg[field] = toTsSpec(pkg[field]);
  }
  if (Array.isArray(pkg.files)) pkg.files = pkg.files.map(toTsSpec);
  if (pkg.bin) {
    if (typeof pkg.bin === "string") pkg.bin = toTsSpec(pkg.bin);
    else if (typeof pkg.bin === "object") {
      for (const [k, v] of Object.entries(pkg.bin)) pkg.bin[k] = toTsSpec(v);
    }
  }
  if (pkg.exports) pkg.exports = rewriteExports(pkg.exports);
  pkg.scriptc = { source: true };
  pkg.blitzts = { ...(pkg.blitzts || {}), tsified: true };
  if (!dryRun) fs.writeFileSync(pjPath, JSON.stringify(pkg, null, 2) + "\n");
}

console.log(`tsify: ${stats.packages} packages, ${stats.converted} .ts emitted, ${stats.removed} JS files removed${dryRun ? " (dry-run)" : ""}`);
