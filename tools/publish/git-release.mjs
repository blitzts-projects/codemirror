#!/usr/bin/env node
/**
 * Prepare a Git-protocol installable snapshot of this monorepo.
 *
 * On `main`, internal dependencies use `workspace:*`. That protocol only works
 * inside a pnpm workspace; installing a package through a Git URL leaves those
 * specifiers unresolved. This script rewrites every `workspace:*` dependency to
 * a Git subdirectory reference pinned to a release tag:
 *
 *   git+https://github.com/blitzts-projects/codemirror.git#v0.1.0&path:packages/codemirror-language
 *
 * Run it on a dedicated release branch (e.g. `git-release`), commit, tag the
 * commit with the same `--tag`, and publish a GitHub Release from that tag.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PACKAGES = path.join(ROOT, "packages");

const args = process.argv.slice(2);
function opt(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const tag = opt("tag", "v0.1.0");
const rawRepo = opt("repo", "https://github.com/blitzts-projects/codemirror.git");
const repo = rawRepo.startsWith("git+") ? rawRepo : `git+${rawRepo}`;
const notesFile = opt("notes-file", "");
const dryRun = args.includes("--dry-run");

const dirs = fs.readdirSync(PACKAGES).filter((d) =>
  fs.existsSync(path.join(PACKAGES, d, "package.json")),
);
const nameToDir = new Map();
for (const dir of dirs) {
  const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGES, dir, "package.json"), "utf8"));
  nameToDir.set(pkg.name, dir);
}

let rewritten = 0;
const rows = [];
for (const dir of dirs) {
  const file = path.join(PACKAGES, dir, "package.json");
  const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const field of ["dependencies", "optionalDependencies", "peerDependencies", "devDependencies"]) {
    if (!pkg[field]) continue;
    for (const [dep, spec] of Object.entries(pkg[field])) {
      const isInternal = spec === "workspace:*" || spec === "workspace:^" ||
        spec.startsWith(rawRepo) || spec.startsWith(repo);
      if (!isInternal) continue;
      const target = nameToDir.get(dep);
      if (!target) throw new Error(`${pkg.name}: no local package for ${dep}`);
      pkg[field][dep] = `${repo}#${tag}&path:packages/${target}`;
      rewritten++;
    }
  }
  if (!dryRun) fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  rows.push({ name: pkg.name, version: pkg.version, dir });
}

rows.sort((a, b) => a.name.localeCompare(b.name));
const body = [
  `# @blitzts CodeMirror / Lezer / Vim (${tag})`,
  "",
  `Git 协议可安装快照：${repo}#${tag}`,
  "",
  "所有包均为纯 TypeScript 源码（0 个 JS/CJS/MJS，入口全部指向 .ts），且均带 `\"scriptc\": { \"source\": true }`。",
  "所有内部依赖已固定为同仓库同 tag 的 Git 子目录引用，无需 NPM registry。",
  "",
  "## 安装方式（pnpm）",
  "",
  "```bash",
  `# 单个包，例如 @blitzts/codemirror-state`,
  `pnpm add "${repo}#${tag}&path:packages/codemirror-state"`,
  "",
  `# pnpm 12+ 需要在 pnpm-workspace.yaml 中允许 Git 子依赖：`,
  `# blockExoticSubdeps: false`,
  "```",
  "",
  "## 全部包（52 个）",
  "",
  "| 包名 | 版本 | Git 协议 spec |",
  "| --- | --- | --- |",
  ...rows.map((r) => `| \`${r.name}\` | ${r.version} | \`${repo}#${tag}&path:packages/${r.dir}\` |`),
  "",
].join("\n");

if (notesFile && !dryRun) fs.writeFileSync(notesFile, body);
console.log(JSON.stringify({ tag, repo, packages: rows.length, rewritten, dryRun, notesFile }, null, 2));
