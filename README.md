# @blitzts/codemirror@0.1.0

Pure TypeScript source release (0 JS/CJS/MJS files) with every historical OpenIDEA/ScriptC patch inlined.

## Install

```bash
pnpm add "@blitzts/codemirror"
# or through Git protocol (pin a tag):
pnpm add "git+https://github.com/blitzts-projects/codemirror.git#<tag>"
```

## Directory / subpath map

| Import path | Source |
| --- | --- |
| `@blitzts/codemirror/codemirror-autocomplete` | `packages/codemirror-autocomplete/dist/index.ts` |
| `@blitzts/codemirror/codemirror-commands` | `packages/codemirror-commands/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-angular` | `packages/codemirror-lang-angular/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-cpp` | `packages/codemirror-lang-cpp/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-css` | `packages/codemirror-lang-css/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-go` | `packages/codemirror-lang-go/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-html` | `packages/codemirror-lang-html/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-java` | `packages/codemirror-lang-java/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-javascript` | `packages/codemirror-lang-javascript/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-jinja` | `packages/codemirror-lang-jinja/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-json` | `packages/codemirror-lang-json/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-less` | `packages/codemirror-lang-less/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-liquid` | `packages/codemirror-lang-liquid/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-markdown` | `packages/codemirror-lang-markdown/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-php` | `packages/codemirror-lang-php/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-python` | `packages/codemirror-lang-python/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-rust` | `packages/codemirror-lang-rust/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-sass` | `packages/codemirror-lang-sass/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-sql` | `packages/codemirror-lang-sql/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-vue` | `packages/codemirror-lang-vue/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-wast` | `packages/codemirror-lang-wast/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-xml` | `packages/codemirror-lang-xml/dist/index.ts` |
| `@blitzts/codemirror/codemirror-lang-yaml` | `packages/codemirror-lang-yaml/dist/index.ts` |
| `@blitzts/codemirror/codemirror-language` | `packages/codemirror-language/dist/index.ts` |
| `@blitzts/codemirror/codemirror-language-data` | `packages/codemirror-language-data/dist/index.ts` |
| `@blitzts/codemirror/codemirror-legacy-modes` | `packages/codemirror-legacy-modes/(subpaths only)` |
| `@blitzts/codemirror/codemirror-lint` | `packages/codemirror-lint/dist/index.ts` |
| `@blitzts/codemirror/codemirror-merge` | `packages/codemirror-merge/dist/index.ts` |
| `@blitzts/codemirror/codemirror-search` | `packages/codemirror-search/dist/index.ts` |
| `@blitzts/codemirror/codemirror-state` | `packages/codemirror-state/dist/index.ts` |
| `@blitzts/codemirror/codemirror-streamparser` | `packages/codemirror-streamparser/dist/index.ts` |
| `@blitzts/codemirror/codemirror-view` | `packages/codemirror-view/dist/index.ts` |
| `@blitzts/codemirror/codemirror-vim` | `packages/codemirror-vim/dist/index.ts` |
| `@blitzts/codemirror/codemirror-vim-core` | `packages/codemirror-vim-core/vim.ts` |
| `@blitzts/codemirror/lezer-common` | `packages/lezer-common/dist/index.ts` |
| `@blitzts/codemirror/lezer-cpp` | `packages/lezer-cpp/dist/index.ts` |
| `@blitzts/codemirror/lezer-css` | `packages/lezer-css/dist/index.ts` |
| `@blitzts/codemirror/lezer-generator` | `packages/lezer-generator/dist/index.ts` |
| `@blitzts/codemirror/lezer-go` | `packages/lezer-go/dist/index.ts` |
| `@blitzts/codemirror/lezer-highlight` | `packages/lezer-highlight/dist/index.ts` |
| `@blitzts/codemirror/lezer-html` | `packages/lezer-html/dist/index.ts` |
| `@blitzts/codemirror/lezer-java` | `packages/lezer-java/dist/index.ts` |
| `@blitzts/codemirror/lezer-javascript` | `packages/lezer-javascript/dist/index.ts` |
| `@blitzts/codemirror/lezer-json` | `packages/lezer-json/dist/index.ts` |
| `@blitzts/codemirror/lezer-lr` | `packages/lezer-lr/dist/index.ts` |
| `@blitzts/codemirror/lezer-markdown` | `packages/lezer-markdown/dist/index.ts` |
| `@blitzts/codemirror/lezer-php` | `packages/lezer-php/dist/index.ts` |
| `@blitzts/codemirror/lezer-python` | `packages/lezer-python/dist/index.ts` |
| `@blitzts/codemirror/lezer-rust` | `packages/lezer-rust/dist/index.ts` |
| `@blitzts/codemirror/lezer-sass` | `packages/lezer-sass/dist/index.ts` |
| `@blitzts/codemirror/lezer-xml` | `packages/lezer-xml/dist/index.ts` |
| `@blitzts/codemirror/lezer-yaml` | `packages/lezer-yaml/dist/index.ts` |
