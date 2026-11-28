#!/usr/bin/env node
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import {
  CANONICAL_STAGE_STATUSES,
  STAGE_STATUS_ALIASES,
  containsId,
  tableRowContainsId,
  findUnsafeMarkup,
} from "./lib/checks.mjs";

const ALLOWED_REQ_STATUSES = new Set(CANONICAL_STAGE_STATUSES);
const ALLOWED_REQ_TYPES = new Set(["FR", "NFR"]);
const ALLOWED_NFR_SCOPES = new Set(["system", "feature"]);
const USE_CASE_ID_RE = /^(?:UC|BR)-[A-Za-z0-9_-]+$/;

const ALLOWED_DIAGRAM_STATUSES = new Set([
  "created",
  "reused",
  "adapted",
  "deferred",
  "not_applicable",
]);

const ALLOWED_CLASSIFICATIONS = new Set(["Public", "Internal", "PII", "Secret"]);

function parseArgs(argv) {
  const args = { docs: "./docs", strict: false, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--strict") args.strict = true;
    else if (token === "--json") args.json = true;
    else if (token === "--docs" && argv[i + 1]) args.docs = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${token}`);
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node validate-catalogs.mjs [options]

Options:
  --docs <dir>    Path to docs root containing catalogs/ (default: ./docs)
  --strict        Treat warnings as failures
  --json          Print machine-readable JSON report
  -h, --help      Show this help message`);
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function loadJson(filePath, errors) {
  if (!(await exists(filePath))) {
    errors.push(`Missing catalog file: ${filePath}`);
    return null;
  }
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch (err) {
    errors.push(`Invalid JSON in ${filePath}: ${err.message}`);
    return null;
  }
}

function slugifyHeading(text) {
  return text
    .toLowerCase()
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function extractHeadings(markdown) {
  const anchors = new Set();
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^#{1,6}\s+(.+)$/.exec(line);
    if (match) anchors.add(slugifyHeading(match[1]));
  }
  return anchors;
}

function extractMarkdownLinks(markdown) {
  const links = [];
  const cleaned = markdown.replace(/```[\s\S]*?```/g, "");
  const regex = /(?<!!)\[[^\]]+\]\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(cleaned)) !== null) {
    const rawTarget = match[1].trim().split(/\s+/)[0];
    links.push(rawTarget);
  }
  return links;
}

function extractDiagramTokens(markdown) {
  const tokens = [];
  const regex = /\{\{diagram:([A-Za-z0-9_-]+)\}\}/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    tokens.push(match[1]);
  }
  return tokens;
}

/**
 * Evidence may list several references separated by "," or ";". Each must be
 * an http(s) URL or a file that exists relative to the docs folder or its
 * parent (usually the repository root). Returns the unresolvable references.
 */
async function findUnresolvableEvidence(evidence, docsDir) {
  const bad = [];
  const refs = evidence.split(/[;,]/).map((r) => r.trim()).filter(Boolean);
  for (const ref of refs) {
    if (/^https?:\/\/\S+$/i.test(ref)) continue;
    const filePart = ref.split("#")[0];
    if (!filePart || /\s/.test(filePart)) {
      bad.push(ref);
      continue;
    }
    const candidates = [path.resolve(docsDir, filePart), path.resolve(path.dirname(docsDir), filePart)];
    let found = false;
    for (const candidate of candidates) {
      if (await exists(candidate)) {
        found = true;
        break;
      }
    }
    if (!found) bad.push(ref);
  }
  return bad;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const docsDir = path.resolve(args.docs);
  const catalogsDir = path.join(docsDir, "catalogs");
  const errors = [];
  const warnings = [];

  const docOrder = await loadJson(path.join(catalogsDir, "document-order.json"), errors);
  const reqCatalog = await loadJson(path.join(catalogsDir, "requirements.json"), errors);
  const apiCatalog = await loadJson(path.join(catalogsDir, "api-catalog.json"), errors);
  const dataCatalog = await loadJson(path.join(catalogsDir, "data-catalog.json"), errors);
  const manifest = await loadJson(path.join(catalogsDir, "manifest.json"), errors);
  const diagCoverage = await loadJson(path.join(catalogsDir, "diagram-coverage.json"), errors);

  const mdContents = new Map();
  const headingMap = new Map();

  // 1. Validate document-order and load all Markdown files
  if (docOrder) {
    const groupIds = new Set((docOrder.groups || []).map((g) => g.id));
    const seenDocIds = new Set();
    const seenSlugs = new Set();

    for (const doc of docOrder.documents || []) {
      if (!doc.id || !doc.slug || !doc.file || !doc.title) {
        errors.push(`document-order.json has incomplete document entry: ${JSON.stringify(doc)}`);
        continue;
      }
      if (seenDocIds.has(doc.id)) errors.push(`Duplicate document id: ${doc.id}`);
      if (seenSlugs.has(doc.slug)) errors.push(`Duplicate document slug: ${doc.slug}`);
      seenDocIds.add(doc.id);
      seenSlugs.add(doc.slug);

      if (doc.group && !groupIds.has(doc.group)) {
        errors.push(`Document "${doc.id}" references unknown group "${doc.group}"`);
      }

      const fullPath = path.join(docsDir, doc.file);
      if (!(await exists(fullPath))) {
        errors.push(`Document file missing on disk: ${doc.file}`);
      } else {
        const text = await readFile(fullPath, "utf8");
        mdContents.set(doc.file, text);
        headingMap.set(path.resolve(fullPath), extractHeadings(text));
      }
    }
  }

  // 2. Validate manifest diagrams and local SVGs
  const diagramIds = new Set();
  if (manifest) {
    for (const diag of manifest.diagrams || []) {
      if (!diag.id || !diag.title || !diag.source) {
        errors.push(`manifest.json has incomplete diagram entry: ${JSON.stringify(diag)}`);
        continue;
      }
      if (diagramIds.has(diag.id)) errors.push(`Duplicate diagram id in manifest: ${diag.id}`);
      diagramIds.add(diag.id);

      const srcPath = path.join(docsDir, diag.source);
      if (!(await exists(srcPath))) {
        errors.push(`Diagram "${diag.id}" source file missing: ${diag.source}`);
      }

      if (diag.renderedSvg) {
        const svgPath = path.join(docsDir, diag.renderedSvg);
        if (!(await exists(svgPath))) {
          errors.push(`Diagram "${diag.id}" rendered SVG missing: ${diag.renderedSvg}`);
        } else {
          const svgText = await readFile(svgPath, "utf8");
          if (!/<svg[\s>]/i.test(svgText)) {
            errors.push(`Diagram "${diag.id}" SVG does not contain an <svg> element: ${diag.renderedSvg}`);
          }
          for (const issue of findUnsafeMarkup(svgText, "svg")) {
            errors.push(`Diagram "${diag.id}" SVG has unsafe markup (${issue.detail}): ${diag.renderedSvg}`);
          }
        }
      }
    }
  }

  // 3. Validate Markdown internal links, anchors, and {{diagram:ID}} embeds
  for (const [relFile, text] of mdContents.entries()) {
    const fileAbs = path.resolve(docsDir, relFile);
    const links = extractMarkdownLinks(text);
    for (const target of links) {
      if (/^(https?:|mailto:|tel:)/i.test(target)) continue;
      const [rawPath, anchor] = target.split("#");
      const resolved = rawPath ? path.resolve(path.dirname(fileAbs), rawPath) : fileAbs;
      if (!(await exists(resolved))) {
        errors.push(`Broken relative link in ${relFile}: "${target}"`);
        continue;
      }
      if (anchor && resolved.endsWith(".md")) {
        let anchors = headingMap.get(resolved);
        if (!anchors) {
          anchors = extractHeadings(await readFile(resolved, "utf8"));
          headingMap.set(resolved, anchors);
        }
        if (!anchors.has(anchor.toLowerCase())) {
          errors.push(`Broken anchor in ${relFile}: "${target}"`);
        }
      }
    }

    for (const diagId of extractDiagramTokens(text)) {
      if (!diagramIds.has(diagId)) {
        errors.push(`Unknown diagram embed {{diagram:${diagId}}} in ${relFile}`);
      }
    }
  }

  // 4. Validate requirements catalog, narrative sync, and TC cross-checks
  const testPlanDoc = mdContents.has("10_Test_Plan.md")
    ? "10_Test_Plan.md"
    : mdContents.has("03_Plan_RTM.md")
      ? "03_Plan_RTM.md"
      : null;
  const rtmDoc = mdContents.has("11_Traceability.md")
    ? "11_Traceability.md"
    : mdContents.has("03_Plan_RTM.md")
      ? "03_Plan_RTM.md"
      : null;

  const reqIds = new Set();
  const reqById = new Map();
  if (reqCatalog) {
    for (const req of reqCatalog.requirements || []) {
      if (req && req.id && !reqById.has(req.id)) reqById.set(req.id, req);
    }

    for (const req of reqCatalog.requirements || []) {
      if (!req.id || !req.type || !req.title || !req.priority) {
        errors.push(`Incomplete requirement entry: ${JSON.stringify(req)}`);
        continue;
      }
      if (reqIds.has(req.id)) errors.push(`Duplicate requirement ID: ${req.id}`);
      reqIds.add(req.id);
      if (!ALLOWED_REQ_TYPES.has(req.type)) {
        errors.push(`Requirement "${req.id}" has invalid type "${req.type}" (allowed: FR, NFR)`);
      }

      if (req.useCase !== undefined && req.useCase !== null && req.useCase !== "") {
        if (typeof req.useCase !== "string" || !USE_CASE_ID_RE.test(req.useCase)) {
          errors.push(`Requirement "${req.id}" has invalid useCase "${req.useCase}" (expected UC-xxx or BR-xxx)`);
        } else {
          if (req.source && mdContents.has(req.source) && !containsId(mdContents.get(req.source), req.useCase)) {
            warnings.push(`Requirement "${req.id}" traces to "${req.useCase}", which does not appear in narrative source ${req.source}`);
          }
          if (rtmDoc && !tableRowContainsId(mdContents.get(rtmDoc), req.useCase)) {
            warnings.push(`Use case / business rule "${req.useCase}" mapped from "${req.id}" is missing in ${rtmDoc} (no table row references it)`);
          }
        }
      }

      if (req.scope !== undefined && req.scope !== null && req.scope !== "") {
        if (req.type !== "NFR") {
          errors.push(`Requirement "${req.id}" sets scope "${req.scope}", which is only allowed on NFR entries`);
        } else if (!ALLOWED_NFR_SCOPES.has(req.scope)) {
          errors.push(`Requirement "${req.id}" has invalid NFR scope "${req.scope}" (allowed: system, feature)`);
        } else if (req.scope === "feature") {
          if (typeof req.feature !== "string" || !req.feature.trim()) {
            errors.push(`Feature-specific NFR "${req.id}" is missing "feature" name`);
          }
          if (typeof req.overrides !== "string" || !req.overrides.trim()) {
            errors.push(`Feature-specific NFR "${req.id}" must specify "overrides" naming a system-wide NFR`);
          } else {
            const baseNfr = reqById.get(req.overrides);
            if (!baseNfr || baseNfr.type !== "NFR" || baseNfr.scope === "feature") {
              errors.push(`Feature-specific NFR "${req.id}" overrides unknown system-wide NFR "${req.overrides}"`);
            } else if (req.source && mdContents.has(req.source) && !containsId(mdContents.get(req.source), req.overrides)) {
              warnings.push(`Feature-specific NFR "${req.id}" overrides "${req.overrides}", which does not appear in narrative source ${req.source}`);
            }
          }
        }
      }
      if (req.overrides !== undefined && req.overrides !== null && req.overrides !== "" && req.scope !== "feature") {
        errors.push(`Requirement "${req.id}" sets "overrides" without scope "feature"`);
      }

      let status = req.status;
      if (STAGE_STATUS_ALIASES.has(status)) {
        const canonical = STAGE_STATUS_ALIASES.get(status);
        warnings.push(`Requirement "${req.id}" uses non-canonical status "${status}"; use "${canonical}"`);
        status = canonical;
      } else if (!ALLOWED_REQ_STATUSES.has(status)) {
        errors.push(
          `Requirement "${req.id}" has invalid status "${status}" (allowed: ${CANONICAL_STAGE_STATUSES.join(", ")})`
        );
      }
      if (req.priority === "P0") {
        if (!req.acceptance || !req.acceptance.trim()) {
          errors.push(`P0 requirement "${req.id}" is missing acceptance criteria`);
        }
        if (!Array.isArray(req.testCases) || req.testCases.length === 0) {
          errors.push(`P0 requirement "${req.id}" has no mapped testCases`);
        }
      }
      const claimsVerification = status && status !== "Planned" && status !== "Not applicable";
      if (claimsVerification && (!req.evidence || !req.evidence.trim())) {
        errors.push(`Requirement "${req.id}" is marked "${status}" without an evidence reference`);
      } else if (claimsVerification) {
        for (const ref of await findUnresolvableEvidence(req.evidence, docsDir)) {
          errors.push(
            `Requirement "${req.id}" evidence "${ref}" is neither an http(s) URL nor an existing file ` +
              `(resolved against the docs folder and its parent)`
          );
        }
      }
      if (req.source) {
        const srcText = mdContents.get(req.source);
        if (!srcText) {
          errors.push(`Requirement "${req.id}" references source not in document-order: ${req.source}`);
        } else if (!containsId(srcText, req.id)) {
          warnings.push(`Requirement "${req.id}" does not appear in narrative source ${req.source}`);
        }
      }
      for (const tcId of req.testCases || []) {
        if (testPlanDoc && !tableRowContainsId(mdContents.get(testPlanDoc), tcId)) {
          errors.push(`Test case "${tcId}" mapped from "${req.id}" is missing in ${testPlanDoc} (no table row references it)`);
        }
        if (rtmDoc && rtmDoc !== testPlanDoc && !tableRowContainsId(mdContents.get(rtmDoc), tcId)) {
          errors.push(`Test case "${tcId}" mapped from "${req.id}" is missing in ${rtmDoc} (no table row references it)`);
        }
      }
    }
  }

  // 5. Validate API catalog cross-references
  const apiIds = new Set();
  if (apiCatalog) {
    for (const ep of apiCatalog.endpoints || []) {
      if (!ep.id || !ep.method || !ep.path || !ep.auth) {
        errors.push(`Incomplete API entry: ${JSON.stringify(ep)}`);
        continue;
      }
      if (apiIds.has(ep.id)) errors.push(`Duplicate API ID: ${ep.id}`);
      apiIds.add(ep.id);

      if (!Array.isArray(ep.errors) || ep.errors.length === 0) {
        warnings.push(`API "${ep.id}" has no documented failure codes`);
      }
      for (const reqId of ep.linkedRequirements || []) {
        if (!reqIds.has(reqId)) {
          errors.push(`API "${ep.id}" links to unknown requirement "${reqId}"`);
        }
      }
      if (ep.source) {
        const srcText = mdContents.get(ep.source);
        if (!srcText) {
          errors.push(`API "${ep.id}" references source not in document-order: ${ep.source}`);
        } else if (!containsId(srcText, ep.id)) {
          warnings.push(`API "${ep.id}" does not appear in narrative source ${ep.source}`);
        }
      }
    }
  }

  // 6. Validate Data catalog integrity
  if (dataCatalog) {
    const seenEntities = new Set();
    for (const entity of dataCatalog.entities || []) {
      if (!entity.name || !Array.isArray(entity.fields)) {
        errors.push(`Incomplete data entity entry: ${JSON.stringify(entity)}`);
        continue;
      }
      if (seenEntities.has(entity.name)) errors.push(`Duplicate data entity: ${entity.name}`);
      seenEntities.add(entity.name);

      const seenFields = new Set();
      for (const field of entity.fields) {
        if (!field.name || !field.type) {
          errors.push(`Entity "${entity.name}" has incomplete field entry: ${JSON.stringify(field)}`);
          continue;
        }
        if (seenFields.has(field.name)) {
          errors.push(`Duplicate field "${entity.name}.${field.name}"`);
        }
        seenFields.add(field.name);
        if (!ALLOWED_CLASSIFICATIONS.has(field.classification)) {
          errors.push(`Field "${entity.name}.${field.name}" has invalid classification "${field.classification}"`);
        }
      }
      if (entity.source) {
        const srcText = mdContents.get(entity.source);
        if (!srcText) {
          errors.push(`Entity "${entity.name}" references source not in document-order: ${entity.source}`);
        } else if (!containsId(srcText, entity.name)) {
          warnings.push(`Entity "${entity.name}" does not appear in narrative source ${entity.source}`);
        }
      }
    }
  }

  // 7. Validate Diagram coverage cross-references
  if (diagCoverage) {
    for (const row of diagCoverage.coverage || []) {
      if (!row.type || !ALLOWED_DIAGRAM_STATUSES.has(row.status)) {
        errors.push(`Invalid diagram-coverage row: ${JSON.stringify(row)}`);
        continue;
      }
      const needsDiagram = ["created", "reused", "adapted"].includes(row.status);
      if (needsDiagram && (!row.diagramId || !diagramIds.has(row.diagramId))) {
        errors.push(`Diagram coverage "${row.type}" (${row.status}) references missing manifest ID "${row.diagramId}"`);
      }
      if (!row.rationale || !row.rationale.trim()) {
        warnings.push(`Diagram coverage "${row.type}" is missing rationale`);
      }
      for (const reqId of row.linkedRequirements || []) {
        if (!reqIds.has(reqId)) {
          errors.push(`Diagram coverage "${row.type}" links to unknown requirement "${reqId}"`);
        }
      }
    }
  }

  const passed = errors.length === 0 && (!args.strict || warnings.length === 0);
  const summary = {
    docsDir,
    timestamp: new Date().toISOString(),
    passed,
    counts: {
      documents: mdContents.size,
      requirements: reqIds.size,
      endpoints: apiIds.size,
      diagrams: diagramIds.size,
      errors: errors.length,
      warnings: warnings.length,
    },
    errors,
    warnings,
  };

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Catalog Validation: ${passed ? "PASS" : "FAIL"} (${docsDir})`);
    console.log(
      `Checked ${summary.counts.documents} docs, ${summary.counts.requirements} requirements, ` +
        `${summary.counts.endpoints} APIs, ${summary.counts.diagrams} diagrams`
    );
    if (errors.length > 0) {
      console.log("\nErrors:");
      for (const err of errors) console.log(`  - ${err}`);
    }
    if (warnings.length > 0) {
      console.log("\nWarnings:");
      for (const warn of warnings) console.log(`  - ${warn}`);
    }
  }

  if (!passed) process.exit(1);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
