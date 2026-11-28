// Shared, zero-dependency helpers for validate-catalogs.mjs and check-portal.mjs.

// ---------------------------------------------------------------------------
// Stage status vocabulary (single source of truth for the tooling)
// ---------------------------------------------------------------------------

export const CANONICAL_STAGE_STATUSES = [
  "Planned",
  "Local verified",
  "Integration verified",
  "Production technical verified",
  "UAT accepted",
  "Not applicable",
];

// Historical spellings mapped to their canonical status. Accepted with a
// warning (which fails --strict) so older catalogs can be migrated.
export const STAGE_STATUS_ALIASES = new Map([
  ["Integration/Staging verified", "Integration verified"],
  ["Integration / Staging verified", "Integration verified"],
  ["Staging verified", "Integration verified"],
  ["Production verified", "Production technical verified"],
]);

// ---------------------------------------------------------------------------
// ID / term matching
// ---------------------------------------------------------------------------

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Remove HTML comments so commented-out rows never count as references. */
export function stripHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, "");
}

/**
 * True when `id` appears as a whole token: `FR-001` does not match `FR-0010`
 * or `XFR-001`, and `records` does not match `primary_records`.
 */
export function containsId(text, id) {
  const re = new RegExp(`(?<![A-Za-z0-9_])${escapeRegex(id)}(?![A-Za-z0-9_])`);
  return re.test(stripHtmlComments(text));
}

/** True when `id` appears as a whole token inside a Markdown table row. */
export function tableRowContainsId(text, id) {
  return stripHtmlComments(text)
    .split(/\r?\n/)
    .some((line) => /^\s*\|/.test(line) && !/^\s*\|[\s|:-]+\|\s*$/.test(line) && containsId(line, id));
}

// ---------------------------------------------------------------------------
// Offline / unsafe markup detection for HTML pages and SVG diagrams
// ---------------------------------------------------------------------------

const EXTERNAL_URL = /^\s*(?:https?:)?\/\//i;
const RESOURCE_ATTRS = new Set(["src", "srcset", "poster", "data", "action", "formaction", "background"]);
const LINK_ATTRS = new Set(["href", "xlink:href"]);
const URL_ATTRS = new Set([...RESOURCE_ATTRS, ...LINK_ATTRS]);
const FORBIDDEN_ELEMENTS = new Set(["iframe", "frame", "object", "embed", "base", "applet"]);

function isJavascriptUrl(value) {
  // Browsers ignore embedded whitespace/control chars when parsing schemes.
  return /^javascript:/i.test(value.replace(/[\s\u0000-\u001f]+/g, ""));
}

/** Returns external URLs referenced from CSS via url(...) or @import. */
export function findExternalCssRefs(css) {
  const refs = [];
  const urlRe = /url\(\s*['"]?\s*((?:https?:)?\/\/[^'")\s]+)/gi;
  const importRe = /@import\s+['"]\s*((?:https?:)?\/\/[^'"\s]+)/gi;
  let m;
  while ((m = urlRe.exec(css)) !== null) refs.push(m[1]);
  while ((m = importRe.exec(css)) !== null) refs.push(m[1]);
  return refs;
}

function parseAttributes(attrText) {
  const attrs = [];
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
  let m;
  while ((m = re.exec(attrText)) !== null) {
    attrs.push({ name: m[1].toLowerCase(), value: m[2] ?? m[3] ?? m[4] ?? "" });
  }
  return attrs;
}

/**
 * Scan HTML or SVG markup for anything that breaks the offline guarantee or
 * executes code. Returns [{ kind: "external" | "unsafe", detail }].
 *
 * context "svg":  any <script> element is forbidden.
 * context "page": <script> is allowed (portal.js) but must be local.
 * In both contexts <a href="https://..."> is a navigation link, not a loaded
 * resource, so it is allowed; javascript: URLs are always rejected.
 * <foreignObject> is allowed because Mermaid emits it for HTML labels.
 */
export function findUnsafeMarkup(markup, context = "page") {
  const issues = [];
  const text = stripHtmlComments(markup);

  if (context === "svg" && /<script[\s>/]/i.test(text)) {
    issues.push({ kind: "unsafe", detail: "forbidden <script> element" });
  }

  const tagRe = /<([a-zA-Z][\w:-]*)\b([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(text)) !== null) {
    const tag = m[1].toLowerCase();
    if (FORBIDDEN_ELEMENTS.has(tag)) {
      issues.push({ kind: "unsafe", detail: `forbidden <${tag}> element` });
    }
    for (const { name, value } of parseAttributes(m[2])) {
      if (/^on[a-z]+$/.test(name)) {
        issues.push({ kind: "unsafe", detail: `inline event handler ${name}= on <${tag}>` });
        continue;
      }
      if (URL_ATTRS.has(name) && isJavascriptUrl(value)) {
        issues.push({ kind: "unsafe", detail: `javascript: URL in ${name}= on <${tag}>` });
        continue;
      }
      const loadsResource = RESOURCE_ATTRS.has(name) || (LINK_ATTRS.has(name) && tag !== "a");
      if (loadsResource) {
        const candidates = name === "srcset" ? value.split(",").map((c) => c.trim().split(/\s+/)[0]) : [value];
        const external = candidates.find((c) => EXTERNAL_URL.test(c));
        if (external) {
          issues.push({ kind: "external", detail: `<${tag} ${name}="${external}"> loads an external resource` });
        }
      }
      if (name === "style") {
        for (const ref of findExternalCssRefs(value)) {
          issues.push({ kind: "external", detail: `inline style on <${tag}> loads ${ref}` });
        }
      }
    }
  }

  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((m = styleRe.exec(text)) !== null) {
    for (const ref of findExternalCssRefs(m[1])) {
      issues.push({ kind: "external", detail: `<style> block loads ${ref}` });
    }
  }

  return issues;
}
