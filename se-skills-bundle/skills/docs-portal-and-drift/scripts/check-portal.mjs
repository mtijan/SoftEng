#!/usr/bin/env node
import { readdir, readFile, access } from "node:fs/promises";
import path from "node:path";
import { findUnsafeMarkup, findExternalCssRefs } from "./lib/checks.mjs";

function parseArgs(argv) {
  const args = {
    portal: "./docs/portal",
    json: false,
    strict: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--json") args.json = true;
    else if (token === "--strict") args.strict = true;
    else if (token === "--portal" && argv[i + 1]) args.portal = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${token}`);
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node check-portal.mjs [options]

Verifies a generated offline HTML/SVG portal without external dependencies:
  - Confirms index.html and local CSS/JS assets exist
  - Rejects external resources (absolute or protocol-relative src/href/srcset,
    CSS url()/@import in stylesheets, <style> blocks, and style attributes)
  - Rejects inline event handlers (on*=), javascript: URLs, and embedding
    elements (<iframe>, <object>, <embed>, <base>)
  - Validates internal HTML links and same-page/cross-page #anchors
  - Validates inline SVGs are free of embedded <script> elements
  - Checks viewport meta, @media print CSS, and non-empty <article> no-JS content

Options:
  --portal <dir>    Generated portal directory (default: ./docs/portal)
  --strict          Treat warnings as failures
  --json            Output machine-readable JSON report
  -h, --help        Show this help message`);
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function extractIds(html) {
  const ids = new Set();
  const regex = /\bid="([^"]+)"/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    ids.add(match[1].toLowerCase());
  }
  return ids;
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const portalDir = path.resolve(args.portal);
  const errors = [];
  const warnings = [];

  if (!(await exists(portalDir))) {
    errors.push(`Portal directory does not exist: ${portalDir}`);
  }

  const htmlFiles = [];
  if (errors.length === 0) {
    const entries = await readdir(portalDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith(".html")) {
        htmlFiles.push(entry.name);
      }
    }
    htmlFiles.sort();
  }

  if (!htmlFiles.includes("index.html")) {
    errors.push("Missing required entry page: index.html");
  }

  const cssPath = path.join(portalDir, "assets", "portal.css");
  const jsPath = path.join(portalDir, "assets", "portal.js");
  if (!(await exists(cssPath))) {
    errors.push("Missing local stylesheet: assets/portal.css");
  } else {
    const css = await readFile(cssPath, "utf8");
    if (!/@media\s+print\b/i.test(css)) {
      warnings.push("assets/portal.css is missing @media print rules");
    }
    for (const ref of findExternalCssRefs(css)) {
      errors.push(`Offline violation: assets/portal.css references external resource ${ref}`);
    }
  }

  if (!(await exists(jsPath))) {
    errors.push("Missing local script: assets/portal.js");
  }

  // Pre-load all HTML pages and collect element IDs for anchor validation
  const pageContents = new Map();
  const pageIds = new Map();
  for (const fileName of htmlFiles) {
    const text = await readFile(path.join(portalDir, fileName), "utf8");
    pageContents.set(fileName, text);
    pageIds.set(fileName, extractIds(text));
  }

  let totalSvgCount = 0;
  let totalLocalLinks = 0;

  for (const [fileName, html] of pageContents.entries()) {
    // 1. Offline zero-CDN and unsafe-markup check (whole page, including inline SVGs)
    for (const issue of findUnsafeMarkup(html, "page")) {
      const label = issue.kind === "external" ? "Offline violation" : "Unsafe markup";
      errors.push(`${label} in ${fileName}: ${issue.detail}`);
    }

    // 2. Responsive viewport meta
    if (!/<meta[^>]+name=["']viewport["']/i.test(html)) {
      errors.push(`Missing responsive viewport meta tag in ${fileName}`);
    }

    // 3. No-JS content readability check
    const articleMatch = /<article>([\s\S]*?)<\/article>/i.exec(html);
    if (!articleMatch || stripTags(articleMatch[1]).length < 20) {
      errors.push(`Page ${fileName} has missing or empty <article> narrative (fails no-JS readability check)`);
    }

    // 4. Inline SVG hygiene
    const svgRegex = /<svg\b[\s\S]*?<\/svg>/gi;
    let svgMatch;
    while ((svgMatch = svgRegex.exec(html)) !== null) {
      totalSvgCount += 1;
      for (const issue of findUnsafeMarkup(svgMatch[0], "svg")) {
        if (issue.detail === "forbidden <script> element") {
          errors.push(`Inline SVG in ${fileName} contains forbidden <script> tag`);
        }
      }
    }

    // 5. Internal link & anchor validation
    const hrefRegex = /<a\b[^>]+href="([^"]+)"/gi;
    let linkMatch;
    while ((linkMatch = hrefRegex.exec(html)) !== null) {
      const href = linkMatch[1].trim();
      if (/^(https?:|mailto:|tel:|javascript:)/i.test(href)) continue;
      totalLocalLinks += 1;

      const [targetFileRaw, anchor] = href.split("#");
      const targetFile = targetFileRaw || fileName;
      const resolved = path.resolve(portalDir, targetFile);
      if (!(await exists(resolved))) {
        errors.push(`Broken internal portal link in ${fileName}: "${href}"`);
        continue;
      }

      if (anchor && targetFile.endsWith(".html")) {
        const ids = pageIds.get(path.basename(targetFile));
        if (ids && !ids.has(anchor.toLowerCase())) {
          errors.push(`Broken portal anchor in ${fileName}: "${href}"`);
        }
      }
    }
  }

  const passed = errors.length === 0 && (!args.strict || warnings.length === 0);
  const summary = {
    portalDir,
    timestamp: new Date().toISOString(),
    passed,
    counts: {
      pages: htmlFiles.length,
      localLinksChecked: totalLocalLinks,
      inlineSvgsChecked: totalSvgCount,
      errors: errors.length,
      warnings: warnings.length,
    },
    errors,
    warnings,
  };

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Portal Integrity Check: ${passed ? "PASS" : "FAIL"} (${portalDir})`);
    console.log(
      `Checked ${summary.counts.pages} HTML pages, ${summary.counts.localLinksChecked} local links, ` +
        `${summary.counts.inlineSvgsChecked} inline SVGs`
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
