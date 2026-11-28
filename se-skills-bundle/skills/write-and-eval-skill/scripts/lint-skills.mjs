#!/usr/bin/env node
// Zero-dependency static linter for agent skill folders (SKILL.md + references/ + scripts/ + assets/).
// Usable standalone after installation:  node <skill-dir>/scripts/lint-skills.mjs --skills <dir>
import { readdir, readFile, access, stat } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);

export const TARGET_SKILL_LINES = 120;
export const MAX_SKILL_LINES = 180;
export const MAX_DESCRIPTION_CHARS = 1024;

const MACHINE_PATH_PATTERNS = [
  { label: "Windows user-home path", regex: /\b[A-Z]:\\Users\\[^\s\\]+/i },
  { label: "macOS user-home path", regex: /(?<![\w.])\/Users\/[a-z0-9._-]+\//i },
  { label: "Linux user-home path", regex: /(?<![\w.])\/home\/[a-z0-9._-]+\//i },
];

// `node ./scripts/x.mjs` or `node scripts/x.mjs` resolves against the agent's CWD
// (usually the user's project), not the skill folder, so it breaks after install.
const CWD_RELATIVE_SCRIPT = /\bnode\s+(?:\.\/)?(scripts|references|assets)\/[\w./-]+/g;
const SKILL_DIR_REF = /<skill-dir>\/((?:scripts|references|assets)\/[\w./-]*[\w-])/g;

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export function parseFrontmatter(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(content);
  if (!match) return null;
  const fields = {};
  let currentKey = null;
  for (const line of match[1].split(/\r?\n/)) {
    const keyMatch = /^([a-zA-Z0-9_-]+):\s*(.*)$/.exec(line);
    if (keyMatch) {
      currentKey = keyMatch[1];
      const rawVal = keyMatch[2].trim();
      fields[currentKey] = /^[>|][+-]?$/.test(rawVal) ? "" : rawVal.replace(/^["']|["']$/g, "");
    } else if (currentKey && /^\s+/.test(line)) {
      const piece = line.trim();
      fields[currentKey] = fields[currentKey] ? `${fields[currentKey]} ${piece}` : piece;
    }
  }
  return { name: (fields.name || "").trim(), description: (fields.description || "").trim() };
}

export function extractRelativeLinks(markdown) {
  const cleaned = markdown.replace(/```[\s\S]*?```/g, "");
  const links = [];
  const regex = /(?<!!)\[[^\]]+\]\(([^)]+)\)/g;
  let match;
  while ((match = regex.exec(cleaned)) !== null) {
    const raw = match[1].trim().split(/\s+/)[0];
    if (!/^(https?:|mailto:|tel:|#)/i.test(raw)) links.push(raw.split("#")[0]);
  }
  return links;
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

/**
 * Lint one skill folder. Returns { errors: string[], warnings: string[], stats }.
 * Rules mirror write-and-eval-skill/SKILL.md so the skill can verify itself.
 */
export async function lintSkill(skillDir) {
  const errors = [];
  const warnings = [];
  const dirName = path.basename(skillDir);
  const label = (rel) => `${dirName}/${rel.split(path.sep).join("/")}`;
  const skillPath = path.join(skillDir, "SKILL.md");
  const stats = { markdown: 0, scripts: 0 };

  if (!(await exists(skillPath))) {
    errors.push(`Missing SKILL.md in ${dirName}`);
    return { errors, warnings, stats };
  }

  const content = await readFile(skillPath, "utf8");
  const lineCount = content.split(/\r?\n/).length;
  if (lineCount > MAX_SKILL_LINES) {
    errors.push(`${dirName}/SKILL.md is ${lineCount} lines (hard cap ${MAX_SKILL_LINES}); move detail into references/`);
  } else if (lineCount > TARGET_SKILL_LINES) {
    warnings.push(`${dirName}/SKILL.md is ${lineCount} lines (target <= ${TARGET_SKILL_LINES})`);
  }

  const fm = parseFrontmatter(content);
  if (!fm) {
    errors.push(`${dirName}/SKILL.md is missing valid YAML frontmatter`);
  } else {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fm.name)) {
      errors.push(`${dirName}/SKILL.md frontmatter name "${fm.name}" must be lowercase kebab-case`);
    }
    if (fm.name !== dirName) {
      errors.push(`${dirName}/SKILL.md frontmatter name "${fm.name}" does not match folder "${dirName}"`);
    }
    if (!fm.description || fm.description.length < 30) {
      errors.push(`${dirName}/SKILL.md description is missing or too short`);
    } else if (fm.description.length > MAX_DESCRIPTION_CHARS) {
      errors.push(`${dirName}/SKILL.md description is ${fm.description.length} chars (max ${MAX_DESCRIPTION_CHARS})`);
    }
    if (fm.description && !/\b(use|when)\b/i.test(fm.description)) {
      warnings.push(`${dirName}/SKILL.md description should say when to use the skill ("Use when ...")`);
    }
  }

  if (!/^##\s+(Anti-Patterns|Red Flags)\b/im.test(content)) {
    errors.push(`${dirName}/SKILL.md has no "## Anti-Patterns" or "## Red Flags" section`);
  }

  const files = await walk(skillDir);
  const skillRoot = path.resolve(skillDir);
  for (const file of files) {
    const rel = path.relative(skillDir, file);

    if (file.endsWith(".md")) {
      stats.markdown += 1;
      const text = await readFile(file, "utf8");

      for (const link of extractRelativeLinks(text)) {
        const resolved = path.resolve(path.dirname(file), link);
        if (!resolved.startsWith(skillRoot + path.sep) && resolved !== skillRoot) {
          errors.push(`Link escapes the skill folder in ${label(rel)}: "${link}" (skills must be self-contained)`);
        } else if (!(await exists(resolved))) {
          errors.push(`Broken relative link in ${label(rel)}: "${link}"`);
        }
      }

      for (const m of text.matchAll(CWD_RELATIVE_SCRIPT)) {
        errors.push(
          `CWD-relative command in ${label(rel)}: "${m[0]}" breaks after install; write "node <skill-dir>/${m[0].replace(/^node\s+(?:\.\/)?/, "")}"`
        );
      }
      for (const m of text.matchAll(SKILL_DIR_REF)) {
        if (!(await exists(path.join(skillDir, m[1])))) {
          errors.push(`Reference to missing bundled file in ${label(rel)}: "<skill-dir>/${m[1]}"`);
        }
      }
    }

    if (/\.(md|mjs|js|json)$/.test(file)) {
      const text = await readFile(file, "utf8");
      for (const rule of MACHINE_PATH_PATTERNS) {
        if (rule.regex.test(text)) errors.push(`${rule.label} found in ${label(rel)}`);
      }
    }

    if (file.endsWith(".mjs")) {
      stats.scripts += 1;
      try {
        await execFileAsync(process.execPath, ["--check", file]);
      } catch (err) {
        errors.push(`Syntax check failed for ${label(rel)}: ${(err.stderr || err.message).trim()}`);
      }
    }
  }

  return { errors, warnings, stats };
}

/** Lint every immediate sub-folder of skillsDir that looks like a skill. */
export async function lintSkills(skillsDir) {
  const entries = await readdir(skillsDir, { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort();
  const result = { skills: dirs, errors: [], warnings: [], stats: { markdown: 0, scripts: 0 } };
  if (dirs.length === 0) result.errors.push(`No skill directories found under ${skillsDir}`);
  for (const name of dirs) {
    const r = await lintSkill(path.join(skillsDir, name));
    result.errors.push(...r.errors);
    result.warnings.push(...r.warnings);
    result.stats.markdown += r.stats.markdown;
    result.stats.scripts += r.stats.scripts;
  }
  return result;
}

function printHelp() {
  console.log(`Usage: node lint-skills.mjs (--skills <dir> | --skill <dir>) [--strict]

Static QA for agent skills:
  - SKILL.md frontmatter: kebab-case name matching the folder, description 30-${MAX_DESCRIPTION_CHARS} chars
  - SKILL.md length: target <= ${TARGET_SKILL_LINES} lines, hard cap ${MAX_SKILL_LINES}
  - "## Anti-Patterns" (or "## Red Flags") section present
  - Relative links resolve and stay inside the skill folder (self-contained)
  - Commands reference bundled files as <skill-dir>/scripts/... (not CWD-relative ./scripts/...)
  - No user-home paths; every .mjs passes node --check

Options:
  --skills <dir>   Folder containing several skill folders
  --skill <dir>    A single skill folder
  --strict         Treat warnings as failures
  -h, --help       Show this help message`);
}

async function main() {
  const argv = process.argv.slice(2);
  let skillsDir = null;
  let skillDir = null;
  let strict = false;
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t === "-h" || t === "--help") return printHelp();
    if (t === "--strict") strict = true;
    else if (t === "--skills" && argv[i + 1]) skillsDir = argv[++i];
    else if (t === "--skill" && argv[i + 1]) skillDir = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${t}`);
  }
  if (!skillsDir && !skillDir) {
    printHelp();
    process.exit(1);
  }
  let result;
  if (skillDir) {
    if (!(await stat(skillDir)).isDirectory()) throw new Error(`Not a directory: ${skillDir}`);
    const r = await lintSkill(path.resolve(skillDir));
    result = { skills: [path.basename(path.resolve(skillDir))], ...r };
  } else {
    result = await lintSkills(path.resolve(skillsDir));
  }
  const passed = result.errors.length === 0 && (!strict || result.warnings.length === 0);
  console.log(`Skill Lint: ${passed ? "PASS" : "FAIL"} (${result.skills.length} skill(s))`);
  if (result.errors.length) console.log(`\nErrors:\n${result.errors.map((e) => `  - ${e}`).join("\n")}`);
  if (result.warnings.length) console.log(`\nWarnings:\n${result.warnings.map((w) => `  - ${w}`).join("\n")}`);
  if (!passed) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
}
