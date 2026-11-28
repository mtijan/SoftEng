#!/usr/bin/env node
// Verifies that se-skills-bundle/ matches skills/: the same skill folders, byte-identical
// files (installer markers excepted), and a SKILL_ROUTER.md rendered from the current
// AGENTS_BOOTSTRAP.md. Fix any drift with `npm run package:bundle`.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderRouter } from "./lib/skill-router.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INSTALL_MARKER = ".installed-by-se-skills.json";
const ROUTER_TEMPLATE = path.join("write-and-eval-skill", "assets", "bootstrap", "AGENTS_BOOTSTRAP.md");

function parseArgs(argv) {
  const args = { skills: path.join(REPO_ROOT, "skills"), bundle: path.join(REPO_ROOT, "se-skills-bundle"), json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--skills" && argv[i + 1]) args.skills = path.resolve(argv[++i]);
    else if (token === "--bundle" && argv[i + 1]) args.bundle = path.resolve(argv[++i]);
    else if (token === "--json") args.json = true;
    else if (token === "-h" || token === "--help") args.help = true;
    else throw new Error(`Unknown or incomplete argument: ${token}`);
  }
  return args;
}

async function listFiles(root, dir = root) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(root, full)));
    else files.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return files.sort();
}

async function skillNames(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("Usage: node scripts/check-bundle.mjs [--skills <dir>] [--bundle <dir>] [--json]");
    return;
  }

  const errors = [];
  const bundleSkills = path.join(args.bundle, "skills");
  const source = await skillNames(args.skills);
  const bundled = await skillNames(bundleSkills);
  for (const name of source.filter((n) => !bundled.includes(n))) errors.push(`Missing from bundle: ${name}`);
  for (const name of bundled.filter((n) => !source.includes(n))) errors.push(`Not in skills/: ${name}`);

  let filesCompared = 0;
  for (const name of source.filter((n) => bundled.includes(n))) {
    const srcDir = path.join(args.skills, name);
    const outDir = path.join(bundleSkills, name);
    const srcFiles = await listFiles(srcDir);
    const outFiles = (await listFiles(outDir)).filter((f) => f !== INSTALL_MARKER);
    for (const file of srcFiles.filter((f) => !outFiles.includes(f))) errors.push(`Missing from bundle: ${name}/${file}`);
    for (const file of outFiles.filter((f) => !srcFiles.includes(f))) errors.push(`Extra in bundle: ${name}/${file}`);
    for (const file of srcFiles.filter((f) => outFiles.includes(f))) {
      filesCompared += 1;
      const [a, b] = await Promise.all([readFile(path.join(srcDir, file)), readFile(path.join(outDir, file))]);
      if (!a.equals(b)) errors.push(`Differs from skills/: ${name}/${file}`);
    }
  }

  const template = await readFile(path.join(args.skills, ROUTER_TEMPLATE), "utf8");
  const expectedRouter = renderRouter(template, source, new Set(source));
  let actualRouter = null;
  try {
    actualRouter = await readFile(path.join(args.bundle, "SKILL_ROUTER.md"), "utf8");
  } catch {
    errors.push("Missing se-skills-bundle/SKILL_ROUTER.md");
  }
  if (actualRouter !== null && actualRouter !== expectedRouter) {
    errors.push("SKILL_ROUTER.md does not match the router rendered from AGENTS_BOOTSTRAP.md");
  }

  const summary = { passed: errors.length === 0, skills: source.length, filesCompared, errors };
  if (args.json) console.log(JSON.stringify(summary, null, 2));
  else {
    console.log(`Bundle Sync Check: ${summary.passed ? "PASS" : "FAIL"} (${source.length} skills, ${filesCompared} files, router)`);
    for (const error of errors) console.log(`  - ${error}`);
    if (errors.length) console.log("Run `npm run package:bundle` to regenerate the bundle.");
  }
  if (!summary.passed) process.exit(1);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
