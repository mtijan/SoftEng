#!/usr/bin/env node
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const args = {
    docs: "./docs",
    out: null,
    title: null,
    renderMermaid: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--render-mermaid") args.renderMermaid = true;
    else if (token === "--docs" && argv[i + 1]) args.docs = argv[++i];
    else if (token === "--out" && argv[i + 1]) args.out = argv[++i];
    else if (token === "--title" && argv[i + 1]) args.title = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${token}`);
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node build-portal.mjs [options]

Options:
  --docs <dir>         Source docs directory (default: ./docs)
  --out <dir>          Output portal directory (default: <docs>/portal)
  --title <text>       Override portal title
  --render-mermaid     Attempt local Mermaid rendering via installed mmdc CLI
  -h, --help           Show this help message`);
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function renderInline(text, docSlugMap) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    const cleanHref = href.trim();
    const [filePart, hash] = cleanHref.split("#");
    const baseName = filePart ? path.basename(filePart) : "";
    let finalHref = cleanHref;
    if (baseName && docSlugMap.has(baseName)) {
      finalHref = `${docSlugMap.get(baseName)}.html${hash ? `#${hash}` : ""}`;
    } else if (!/^(https?:|mailto:|tel:|#)/i.test(cleanHref) && filePart && !/\.html?$/i.test(filePart)) {
      return `<span class="source-ref" title="Repository source file">${label} (<code>${escapeHtml(cleanHref)}</code>)</span>`;
    }
    const isExternal = /^https?:\/\//i.test(finalHref);
    const rel = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${escapeHtml(finalHref)}"${rel}>${label}</a>`;
  });
  return out;
}

function renderMarkdown(markdown, docSlugMap, diagramBlocks) {
  const lines = markdown.split(/\r?\n/);
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code blocks
    const fence = /^```([A-Za-z0-9_-]*)\s*$/.exec(trimmed);
    if (fence) {
      const lang = fence[1] || "text";
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(
        `<pre class="code-block" data-lang="${escapeHtml(lang)}"><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
      );
      continue;
    }

    // Diagram embed token
    const diagMatch = /^\{\{diagram:([A-Za-z0-9_-]+)\}\}$/.exec(trimmed);
    if (diagMatch) {
      const diagId = diagMatch[1];
      html.push(diagramBlocks.get(diagId) || `<p class="callout-warn">Missing diagram: ${escapeHtml(diagId)}</p>`);
      i += 1;
      continue;
    }

    // Headings
    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length;
      const content = heading[2];
      const id = slugify(content);
      html.push(`<h${level} id="${id}">${renderInline(content, docSlugMap)}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      html.push("<hr>");
      i += 1;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      html.push(`<blockquote><p>${renderInline(quoteLines.join(" "), docSlugMap)}</p></blockquote>`);
      continue;
    }

    // GFM Tables
    if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const parseRow = (rowStr) =>
        rowStr
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = parseRow(lines[i]);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim().includes("|") && !/^#{1,6}\s/.test(lines[i].trim())) {
        bodyRows.push(parseRow(lines[i]));
        i += 1;
      }

      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h, docSlugMap)}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, docSlugMap)}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      html.push(`<div class="table-wrap" data-filterable="true"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered or ordered lists
    if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const isOrdered = /^\d+\.\s+/.test(trimmed);
      const tag = isOrdered ? "ol" : "ul";
      const itemRegex = isOrdered ? /^\d+\.\s+/ : /^[-*+]\s+/;
      const items = [];
      while (i < lines.length && itemRegex.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(itemRegex, ""), docSlugMap)}</li>`);
        i += 1;
      }
      html.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,6}\s|```|>|[-*+]\s|\d+\.\s|\{\{diagram:|[-*_]{3,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    html.push(`<p>${renderInline(paraLines.join(" "), docSlugMap)}</p>`);
  }

  return html.join("\n");
}

function buildCss() {
  return `:root {
  --bg: #f6f5f1;
  --surface: #ffffff;
  --surface-alt: #efede7;
  --text: #1c1917;
  --muted: #57534e;
  --border: #d6d3cb;
  --accent: #0f4c5c;
  --accent-soft: #e0f0f4;
  --code-bg: #f1efe9;
  --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
}
[data-theme="dark"] {
  --bg: #141517;
  --surface: #1c1e22;
  --surface-alt: #24272d;
  --text: #ecebe8;
  --muted: #a6a39d;
  --border: #333740;
  --accent: #5cb8cc;
  --accent-soft: #1b3138;
  --code-bg: #262a31;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  line-height: 1.65;
}
.layout {
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  min-height: 100vh;
}
.sidebar {
  background: var(--surface);
  border-right: 1px solid var(--border);
  padding: 1.25rem;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
}
.brand {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 0 0 0.25rem;
}
.meta { font-size: 0.8rem; color: var(--muted); margin: 0 0 1rem; }
.nav-group { margin: 1.1rem 0 0.35rem; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 700; }
.nav-list { list-style: none; padding: 0; margin: 0; }
.nav-list a {
  display: block;
  padding: 0.35rem 0.6rem;
  border-radius: 6px;
  color: var(--text);
  text-decoration: none;
  font-size: 0.9rem;
}
.nav-list a:hover { background: var(--surface-alt); }
.nav-list a[aria-current="page"] { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.main { padding: 1.5rem 2.5rem 3.5rem; max-width: 980px; width: 100%; }
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding-bottom: 0.85rem;
  margin-bottom: 1.5rem;
  border-bottom: 1px solid var(--border);
}
.breadcrumb { font-size: 0.85rem; color: var(--muted); }
.breadcrumb a { color: var(--accent); text-decoration: none; }
.btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  padding: 0.35rem 0.7rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.82rem;
}
.btn:hover { background: var(--surface-alt); }
h1, h2, h3, h4 { line-height: 1.3; letter-spacing: -0.015em; }
h1 { margin-top: 0; font-size: 1.85rem; }
h2 { margin-top: 2rem; border-bottom: 1px solid var(--border); padding-bottom: 0.3rem; font-size: 1.3rem; }
a { color: var(--accent); }
code {
  font-family: var(--font-mono);
  font-size: 0.86em;
  background: var(--code-bg);
  padding: 0.12rem 0.35rem;
  border-radius: 4px;
}
pre.code-block {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1rem;
  overflow-x: auto;
}
pre.code-block code { background: transparent; padding: 0; }
blockquote {
  margin: 1rem 0;
  padding: 0.5rem 1rem;
  border-left: 3px solid var(--accent);
  background: var(--surface-alt);
  border-radius: 0 6px 6px 0;
}
.table-controls { margin-bottom: 0.5rem; }
.table-filter {
  width: min(320px, 100%);
  padding: 0.4rem 0.65rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font-size: 0.85rem;
}
.table-wrap { overflow-x: auto; margin: 1rem 0 1.5rem; }
table { width: 100%; border-collapse: collapse; background: var(--surface); border: 1px solid var(--border); font-size: 0.9rem; }
th, td { text-align: left; padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--border); vertical-align: top; }
th { background: var(--surface-alt); font-weight: 600; }
.diagram-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  margin: 1.5rem 0;
  overflow: hidden;
}
.diagram-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.65rem 1rem;
  background: var(--surface-alt);
  border-bottom: 1px solid var(--border);
  font-size: 0.85rem;
}
.diagram-toolbar { display: flex; gap: 0.35rem; }
.diagram-canvas { padding: 1rem; overflow: auto; text-align: center; }
.diagram-canvas svg { max-width: 100%; height: auto; transform-origin: top center; transition: transform 0.15s ease; }
.diagram-caption { padding: 0.6rem 1rem; font-size: 0.8rem; color: var(--muted); border-top: 1px solid var(--border); }
.pager {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 2.5rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--border);
}
.pager a {
  display: inline-block;
  padding: 0.55rem 0.9rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  text-decoration: none;
  background: var(--surface);
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  z-index: 1000;
}
.modal-backdrop[hidden] { display: none; }
.modal-dialog {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  max-width: 96vw;
  max-height: 92vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.modal-body { overflow: auto; padding: 1rem; text-align: center; }
@media (max-width: 860px) {
  .layout { grid-template-columns: 1fr; }
  .sidebar { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--border); }
  .main { padding: 1.25rem; }
}
@media print {
  .sidebar, .topbar .btn, .table-controls, .diagram-toolbar, .pager, .modal-backdrop { display: none !important; }
  .layout { display: block; }
  .main { max-width: none; padding: 0; }
  body { background: #fff; color: #000; }
}
`;
}

function buildJs() {
  return `(function () {
  var root = document.documentElement;
  var savedTheme = null;
  try { savedTheme = localStorage.getItem("docs-portal-theme"); } catch (e) {}
  if (savedTheme === "dark" || savedTheme === "light") {
    root.setAttribute("data-theme", savedTheme);
  }

  var toggle = document.getElementById("theme-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("docs-portal-theme", next); } catch (e) {}
    });
  }

  document.querySelectorAll('.table-wrap[data-filterable="true"]').forEach(function (wrap) {
    var table = wrap.querySelector("table");
    if (!table) return;
    var rows = Array.prototype.slice.call(table.querySelectorAll("tbody tr"));
    if (rows.length < 2) return;
    var ctrl = document.createElement("div");
    ctrl.className = "table-controls";
    var input = document.createElement("input");
    input.type = "search";
    input.className = "table-filter";
    input.placeholder = "Filter table rows...";
    input.setAttribute("aria-label", "Filter table rows");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      rows.forEach(function (row) {
        row.style.display = row.textContent.toLowerCase().indexOf(q) !== -1 ? "" : "none";
      });
    });
    ctrl.appendChild(input);
    wrap.parentNode.insertBefore(ctrl, wrap);
  });

  var modal = document.getElementById("diagram-modal");
  var modalTitle = document.getElementById("modal-title");
  var modalBody = document.getElementById("modal-body");
  var modalClose = document.getElementById("modal-close");

  function closeModal() {
    if (modal) modal.hidden = true;
  }
  if (modalClose) modalClose.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", function (ev) {
      if (ev.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") closeModal();
  });

  document.querySelectorAll(".diagram-card").forEach(function (card) {
    var svg = card.querySelector(".diagram-canvas svg");
    if (!svg) return;
    var scale = 1;
    function applyScale() {
      svg.style.transform = "scale(" + scale.toFixed(2) + ")";
    }
    var zoomIn = card.querySelector("[data-action='zoom-in']");
    var zoomOut = card.querySelector("[data-action='zoom-out']");
    var reset = card.querySelector("[data-action='zoom-reset']");
    var full = card.querySelector("[data-action='fullscreen']");
    if (zoomIn) zoomIn.addEventListener("click", function () { scale = Math.min(2.5, scale + 0.25); applyScale(); });
    if (zoomOut) zoomOut.addEventListener("click", function () { scale = Math.max(0.5, scale - 0.25); applyScale(); });
    if (reset) reset.addEventListener("click", function () { scale = 1; applyScale(); });
    if (full && modal && modalBody && modalTitle) {
      full.addEventListener("click", function () {
        modalTitle.textContent = card.getAttribute("data-title") || "Diagram";
        modalBody.innerHTML = "";
        modalBody.appendChild(svg.cloneNode(true));
        modal.hidden = false;
        if (modalClose) modalClose.focus();
      });
    }
  });
})();
`;
}

async function prepareDiagramBlocks(docsDir, manifest, renderMermaid) {
  const blocks = new Map();
  for (const diag of manifest.diagrams || []) {
    const srcPath = path.join(docsDir, diag.source);
    const svgPath = diag.renderedSvg ? path.join(docsDir, diag.renderedSvg) : null;

    if (renderMermaid && diag.source.endsWith(".mmd") && svgPath) {
      try {
        await execFileAsync("mmdc", ["-i", srcPath, "-o", svgPath]);
      } catch (err) {
        console.warn(`Warning: local mmdc render skipped for ${diag.id}: ${err.message}`);
      }
    }

    let canvasHtml = "";
    if (svgPath && (await exists(svgPath))) {
      const svgMarkup = await readFile(svgPath, "utf8");
      canvasHtml = svgMarkup;
    } else if (await exists(srcPath)) {
      const rawSource = await readFile(srcPath, "utf8");
      canvasHtml = `<pre class="code-block"><code>${escapeHtml(rawSource)}</code></pre>`;
    } else {
      canvasHtml = `<p>Diagram source unavailable: ${escapeHtml(diag.source)}</p>`;
    }

    const toolbar = svgPath
      ? `<div class="diagram-toolbar">
          <button type="button" class="btn" data-action="zoom-out">-</button>
          <button type="button" class="btn" data-action="zoom-reset">Reset</button>
          <button type="button" class="btn" data-action="zoom-in">+</button>
          <button type="button" class="btn" data-action="fullscreen">Fullscreen</button>
        </div>`
      : "";

    const captionParts = [
      `<strong>${escapeHtml(diag.id)}</strong>`,
      diag.notation ? `Notation: ${escapeHtml(diag.notation)}` : "",
      diag.limitations ? `Limits: ${escapeHtml(diag.limitations)}` : "",
    ].filter(Boolean);

    blocks.set(
      diag.id,
      `<figure class="diagram-card" id="diagram-${escapeHtml(diag.id)}" data-title="${escapeHtml(diag.title)}">
  <div class="diagram-head">
    <span><strong>${escapeHtml(diag.title)}</strong> (${escapeHtml(diag.id)})</span>
    ${toolbar}
  </div>
  <div class="diagram-canvas">${canvasHtml}</div>
  <figcaption class="diagram-caption">${captionParts.join(" | ")}</figcaption>
</figure>`
    );
  }
  return blocks;
}

function renderSidebar(docOrder, currentSlug, portalTitle) {
  const groupHtml = (docOrder.groups || [])
    .map((group) => {
      const docs = (docOrder.documents || []).filter((d) => d.group === group.id);
      if (docs.length === 0) return "";
      const items = docs
        .map((d) => {
          const current = d.slug === currentSlug ? ' aria-current="page"' : "";
          return `<li><a href="${escapeHtml(d.slug)}.html"${current}>${escapeHtml(d.title)}</a></li>`;
        })
        .join("");
      return `<div class="nav-group">${escapeHtml(group.label)}</div><ul class="nav-list">${items}</ul>`;
    })
    .join("");

  return `<aside class="sidebar" aria-label="Documentation Navigation">
  <p class="brand">${escapeHtml(portalTitle)}</p>
  <p class="meta">Version ${escapeHtml(docOrder.version || "0.1.0")} | Offline Portal</p>
  ${groupHtml}
</aside>`;
}

function renderPage({ portalTitle, doc, docOrder, bodyHtml, prevDoc, nextDoc }) {
  const sidebar = renderSidebar(docOrder, doc.slug, portalTitle);
  const prevLink = prevDoc
    ? `<a href="${escapeHtml(prevDoc.slug)}.html">&larr; ${escapeHtml(prevDoc.title)}</a>`
    : "<span></span>";
  const nextLink = nextDoc
    ? `<a href="${escapeHtml(nextDoc.slug)}.html">${escapeHtml(nextDoc.title)} &rarr;</a>`
    : "<span></span>";

  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(doc.title)} — ${escapeHtml(portalTitle)}</title>
  <link rel="stylesheet" href="./assets/portal.css">
</head>
<body>
  <div class="layout">
    ${sidebar}
    <main class="main">
      <div class="topbar">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="index.html">${escapeHtml(portalTitle)}</a> / <span>${escapeHtml(doc.title)}</span>
        </nav>
        <button type="button" id="theme-toggle" class="btn">Toggle Theme</button>
      </div>
      <article>
        ${bodyHtml}
      </article>
      <nav class="pager" aria-label="Document Pagination">
        ${prevLink}
        ${nextLink}
      </nav>
    </main>
  </div>
  <div id="diagram-modal" class="modal-backdrop" hidden role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="modal-dialog">
      <div class="diagram-head">
        <strong id="modal-title">Diagram</strong>
        <button type="button" id="modal-close" class="btn">Close (Esc)</button>
      </div>
      <div id="modal-body" class="modal-body"></div>
    </div>
  </div>
  <script src="./assets/portal.js" defer></script>
</body>
</html>
`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const docsDir = path.resolve(args.docs);
  const outDir = path.resolve(args.out || path.join(docsDir, "portal"));
  const catalogsDir = path.join(docsDir, "catalogs");

  const docOrder = JSON.parse(await readFile(path.join(catalogsDir, "document-order.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(catalogsDir, "manifest.json"), "utf8"));
  const portalTitle = args.title || docOrder.projectTitle || "Engineering Documentation";

  const docSlugMap = new Map();
  for (const doc of docOrder.documents || []) {
    docSlugMap.set(path.basename(doc.file), doc.slug);
  }

  const diagramBlocks = await prepareDiagramBlocks(docsDir, manifest, args.renderMermaid);

  await mkdir(path.join(outDir, "assets"), { recursive: true });
  await writeFile(path.join(outDir, "assets", "portal.css"), buildCss(), "utf8");
  await writeFile(path.join(outDir, "assets", "portal.js"), buildJs(), "utf8");

  const docs = docOrder.documents || [];
  for (let idx = 0; idx < docs.length; idx += 1) {
    const doc = docs[idx];
    const mdText = await readFile(path.join(docsDir, doc.file), "utf8");
    const bodyHtml = renderMarkdown(mdText, docSlugMap, diagramBlocks);
    const html = renderPage({
      portalTitle,
      doc,
      docOrder,
      bodyHtml,
      prevDoc: idx > 0 ? docs[idx - 1] : null,
      nextDoc: idx + 1 < docs.length ? docs[idx + 1] : null,
    });

    if (/<(script|link)[^>]+https?:\/\//i.test(html)) {
      throw new Error(`Offline violation: external CDN asset detected in generated page ${doc.slug}.html`);
    }

    await writeFile(path.join(outDir, `${doc.slug}.html`), html, "utf8");
  }

  console.log(`Built offline portal (${docs.length} pages) at: ${outDir}`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
