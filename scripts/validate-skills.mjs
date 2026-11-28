#!/usr/bin/env node
// Repository-level QA: runs the portable skill linter shipped inside write-and-eval-skill,
// then adds checks that only make sense for this repository (cross-file links, stage
// vocabulary, private forbidden terms, syntax of every script outside skills/).
import { readdir, readFile, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lintSkills, extractRelativeLinks } from "../skills/write-and-eval-skill/scripts/lint-skills.mjs";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SKILLS_DIR = path.join(REPO_ROOT, "skills");

// Optional, git-ignored list of private terms (old project names, local folders) that must
// never ship. One literal term per line, case-insensitive; lines starting with # are comments.
// Kept out of the repository so the blocklist itself does not leak those names.
const LOCAL_FORBIDDEN_TERMS = path.join(__dirname, "forbidden-terms.local.txt");

// Canonical stage vocabulary (must match skills/docs-portal-and-drift/scripts/lib/checks.mjs).
// Non-canonical spellings in Markdown make skills disagree with the catalog validator.
const NONCANONICAL_STAGE_TERMS = [
  { regex: /Integration\s*\/\s*Staging\s+verified/i, use: "Integration verified" },
  { regex: /(?<!technical\s)\bProduction verified\b/i, use: "Production technical verified" },
  { regex: /(?<!Integration\s|\/\s?)\bStaging verified\b/i, use: "Integration verified" },
];

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function loadLocalForbiddenTerms() {
  if (!(await exists(LOCAL_FORBIDDEN_TERMS))) return [];
  const lines = (await readFile(LOCAL_FORBIDDEN_TERMS, "utf8")).split(/\r?\n/);
  return lines.map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}

async function walkFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".worktrees", ".cache", "tmp", "se-skills-bundle"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walkFiles(full)));
    else out.push(full);
  }
  return out;
}

async function main() {
  const lint = await lintSkills(SKILLS_DIR);
  const errors = [...lint.errors];
  const warnings = [...lint.warnings];

  const forbiddenTerms = await loadLocalForbiddenTerms();
  const allFiles = await walkFiles(REPO_ROOT);
  let checkedMarkdown = 0;
  let checkedScripts = 0;

  for (const filePath of allFiles) {
    const rel = path.relative(REPO_ROOT, filePath);
    if (path.resolve(filePath) === LOCAL_FORBIDDEN_TERMS) continue;
    const insideSkills = rel.startsWith(`skills${path.sep}`);

    if (/\.(md|mjs|js|json|yml)$/.test(filePath)) {
      const text = await readFile(filePath, "utf8");
      const lower = text.toLowerCase();
      for (const term of forbiddenTerms) {
        if (lower.includes(term.toLowerCase())) {
          errors.push(`Private forbidden term from forbidden-terms.local.txt found in ${rel}`);
        }
      }
    }

    if (filePath.endsWith(".md")) {
      checkedMarkdown += 1;
      const text = await readFile(filePath, "utf8");
      // Links inside skills/ are already checked (and kept self-contained) by lint-skills.
      if (!insideSkills) {
        for (const link of extractRelativeLinks(text)) {
          if (!(await exists(path.resolve(path.dirname(filePath), link)))) {
            errors.push(`Broken relative link in ${rel}: "${link}"`);
          }
        }
      }
      for (const term of NONCANONICAL_STAGE_TERMS) {
        const hit = term.regex.exec(text);
        if (hit) errors.push(`Non-canonical stage status "${hit[0]}" in ${rel}; use "${term.use}"`);
      }
    }

    if (filePath.endsWith(".mjs")) {
      checkedScripts += 1;
      // Scripts inside skills/ are syntax-checked by lint-skills.
      if (!insideSkills) {
        try {
          await execFileAsync(process.execPath, ["--check", filePath]);
        } catch (err) {
          errors.push(`Syntax check failed for ${rel}: ${err.stderr || err.message}`);
        }
      }
    }
  }

  const passed = errors.length === 0;
  console.log(`Skills Repository Validation: ${passed ? "PASS" : "FAIL"}`);
  console.log(
    `Checked ${lint.skills.length} skills, ${checkedMarkdown} Markdown files, ${checkedScripts} ESM scripts` +
      (forbiddenTerms.length ? `, ${forbiddenTerms.length} private forbidden terms` : "")
  );
  if (errors.length > 0) {
    console.log("\nErrors:");
    for (const err of errors) console.log(`  - ${err}`);
  }
  if (warnings.length > 0) {
    console.log("\nWarnings:");
    for (const warn of warnings) console.log(`  - ${warn}`);
  }
  if (!passed) process.exit(1);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
