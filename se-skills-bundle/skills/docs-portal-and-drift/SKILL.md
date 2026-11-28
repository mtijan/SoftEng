---
name: docs-portal-and-drift
description: >-
  Scaffold a structured docs workspace, maintain machine-readable JSON catalogs
  (requirements, API, data, diagram coverage, manifest, document order), run
  automated drift validation, and build a zero-CDN offline HTML/SVG
  documentation portal. Use when setting up or synchronizing full engineering
  documentation and portals.
---

# Docs Portal and Drift Validation

Keep Markdown narratives, diagrams, and machine-readable catalogs synchronized, and generate an offline HTML/SVG portal whenever structured documentation delivery is needed.

## Core Rules

1. **Sources are truth; HTML/SVG outputs are generated:** Edit Markdown (`docs/*.md`), diagram sources (`docs/diagrams/*.mmd`, `*.bpmn`), and JSON catalogs (`docs/catalogs/*.json`) first, then rebuild. Never hand-edit generated HTML pages.
2. **Proportional adoption:** Not every project needs a full HTML portal or the 18 Markdown documents of the `full` profile. Use `--profile minimal` for compact projects and `--profile full` for multi-module systems.
3. **Zero-CDN offline guarantee:** Generated HTML/SVG portals must render cleanly offline without external CDNs, and core narrative/tables must remain readable with JavaScript disabled.
4. **Never re-run one-off generator scripts over edited docs:** Use maintained tooling (`scaffold-docs.mjs` skips existing files unless `--force` is passed; `build-portal.mjs` only overwrites the generated portal output directory).
5. **Portal checks do not prove application behavior:** Passing catalog validation, portal build, or browser checks proves documentation integrity only—never mark application code `Local verified` from portal checks.

## Bundled Scripts

All scripts are zero-dependency Node.js ESM (`>=18`) utilities bundled in this skill's `scripts/` folder. Run them from the project root and replace `<skill-dir>` with the folder containing this `SKILL.md` (for example `.agents/skills/docs-portal-and-drift`):

1. **Scaffold a docs workspace:**
   ```bash
   node <skill-dir>/scripts/scaffold-docs.mjs --target ./docs --project "System Name" --profile full
   ```
   Supports `--profile minimal | full` and `--force` (optional). Existing files are preserved by default.

2. **Validate catalogs and detect drift:**
   ```bash
   node <skill-dir>/scripts/validate-catalogs.mjs --docs ./docs --strict
   ```
   Verifies all 6 catalogs against Markdown sources, checks internal links/anchors, `{{diagram:ID}}` references, `FR`/`NFR` P0 acceptance, whole-token `TC` cross-references in Test Plan & RTM table rows, resolvable evidence references (URL or existing file) for every verified status, `API` and `data` dictionary alignment, and unsafe SVG markup (scripts, `on*=` handlers, `javascript:` URLs, external resources). Pass `--json` to print a structured report to stdout; redirect it into `docs/evidence/` to keep it.

3. **Build and verify the offline HTML/SVG portal:**
   ```bash
   node <skill-dir>/scripts/build-portal.mjs --docs ./docs --out ./docs/portal
   node <skill-dir>/scripts/check-portal.mjs --portal ./docs/portal --strict
   ```
   Generates static offline HTML following `catalogs/document-order.json`, with grouped sidebar navigation, breadcrumbs, previous/next links, progressive table search/filter, light/dark theme toggle, interactive SVG zoom/reset/fullscreen modal (`Escape` to close), and print CSS. `check-portal.mjs` verifies zero external resources (including protocol-relative URLs, `srcset`, and CSS `url()`/`@import`), no inline event handlers, `javascript:` URLs or embedding elements, internal HTML link/anchor integrity, inline SVG hygiene, viewport/print rules, and non-empty `<article>` no-JS readability. Pass `--render-mermaid` on build to invoke a local `mmdc` binary if installed.

## Catalog Synchronization Rules

Consult [catalog-schemas.md](./references/catalog-schemas.md) for exact JSON fields:

| Catalog File | Must Stay Synchronized With |
| --- | --- |
| `document-order.json` | File list, reading order, navigation groups, and portal sidebar |
| `requirements.json` | `FR`/`NFR` tables, priorities, P0 acceptance criteria, `TC` links, evidence, and stage status |
| `api-catalog.json` | Endpoint/event tables, auth/role scope, linked `FR` IDs, error codes, and idempotency rules |
| `data-catalog.json` | Physical/logical entities, fields, keys/references, ownership/scope, and PII classification |
| `diagram-coverage.json` | Coverage classification (`created`, `reused`, `adapted`, `deferred`, `not_applicable`), manifest IDs, and notation limits |
| `manifest.json` | Editable diagram source files (`.mmd`, `.bpmn`), rendered local `.svg` files, titles, and notation labels |

## Verification Flow After Documentation Edits
1. Edit source Markdown, diagrams, and catalogs.
2. Run `validate-catalogs.mjs` and resolve every reported drift error.
3. Run `build-portal.mjs` if a portal is maintained.
4. If UI/navigation/diagrams changed and a browser test harness exists in the project, run responsive offline checks (`375px`, `768px`, `1440px`, print, and no-JS) and log results in `docs/evidence/` before final rebuild.

## Anti-Patterns to Reject
- Hand-editing generated HTML under the portal output folder "just this once" — the next build silently erases it.
- Re-running `scaffold-docs.mjs --force` over documents the user has already edited.
- Writing `evidence: "tests passed"` or flipping a status to verified just to make validation green; evidence must be a real file or URL.
- Deleting a catalog entry to silence a `--strict` failure instead of fixing the drift it reports.
- Treating a passing `validate-catalogs`/`check-portal` run as proof that the application works.
- Scaffolding the full 18-document profile and portal for a small feature where `--profile minimal` suffices.
