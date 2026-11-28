#!/usr/bin/env node
import { readdir, readFile, writeFile, cp, access, realpath } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyTransaction, entryAt, installLockPath, withInstallLock } from "./lib/install-transaction.mjs";
import { renderRouter } from "./lib/skill-router.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SKILLS_SRC = path.join(REPO_ROOT, "skills");
const BOOTSTRAP_ROUTER_SRC = path.join(SKILLS_SRC, "write-and-eval-skill", "assets", "bootstrap", "AGENTS_BOOTSTRAP.md");

// Written into every installed skill folder so later installs/uninstalls can tell our
// copies apart from same-named skills the user wrote or got elsewhere.
const INSTALL_MARKER = ".installed-by-se-skills.json";
const ROUTER_BEGIN = "<!-- BEGIN SE-SKILLS-ROUTER -->";
const ROUTER_END = "<!-- END SE-SKILLS-ROUTER -->";
const ROUTER_APPENDED = "<!-- SE-SKILLS-APPENDED -->";

function parseArgs(argv) {
  const args = {
    target: null,
    dest: null,
    workspace: process.cwd(),
    skills: [],
    withBootstrap: false,
    wireRules: null,
    dryRun: false,
    list: false,
    uninstall: false,
    force: false,
    backup: true,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    const hasValue = argv[i + 1] && !argv[i + 1].startsWith("--");
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--list") args.list = true;
    else if (token === "--uninstall") args.uninstall = true;
    else if (token === "--with-bootstrap") args.withBootstrap = true;
    else if (token === "--force") args.force = true;
    else if (token === "--no-backup") args.backup = false;
    else if (token === "--wire-rules" && hasValue) args.wireRules = argv[++i];
    else if (token === "--target" && hasValue) args.target = argv[++i];
    else if (token === "--dest" && hasValue) args.dest = argv[++i];
    else if (token === "--workspace" && hasValue) args.workspace = argv[++i];
    else if (token === "--skill" && hasValue) {
      const names = argv[++i].split(",").map((name) => name.trim()).filter(Boolean);
      if (names.length === 0) throw new Error("--skill requires at least one skill name");
      args.skills.push(...names);
    } else {
      throw new Error(`Unknown or incomplete argument: ${token}`);
    }
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node scripts/install-skills.mjs [options]

Options:
  --list                       List available skills in this repository
  --target <preset>            Target agent directory preset (verify the path your harness reads):
                                 antigravity-global (~/.gemini/config/skills)
                                 workspace          (<workspace>/.agents/skills)
                                 codex              ($CODEX_HOME/skills or ~/.codex/skills)
                                 claude             (~/.claude/skills)
                                 cursor             (~/.cursor/skills)
                                 custom             (requires --dest <dir>)
  --workspace <dir>            Workspace root used with --target workspace (default: CWD)
  --dest <dir>                 Custom destination directory (used with --target custom)
  --skill <a,b>                Install/uninstall only selected skills (repeatable)
  --with-bootstrap             Also write SKILL_ROUTER.md next to the skills folder
  --wire-rules <file>          Manage a fenced router block in AGENTS.md, CLAUDE.md, GEMINI.md,
                               or a custom file. Later installs/uninstalls update it automatically.
  --uninstall                  Remove matching skills from destination instead of installing
  --force                      Also replace/remove same-named folders this tool did not install
  --no-backup                  Do not back up folders/files before replacing or removing them
  --dry-run                    Show planned operations without writing or deleting files
  -h, --help                   Show this help message

Safety:
  Every folder or file that would be replaced or removed is first copied to
  <parent-of-skills-folder>/.skill-backups/<timestamp>/ (unless --no-backup).
  Same-named skill folders without the ${INSTALL_MARKER} marker are treated
  as user-owned: the whole run stops before changing anything unless --force.
  Managed routers list the installed suite skills and are removed when the last skill is removed.
  --wire-rules preserves the user's content outside its managed block.`);
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function discoverSkills() {
  const entries = await readdir(SKILLS_SRC, { withFileTypes: true });
  const names = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (await exists(path.join(SKILLS_SRC, entry.name, "SKILL.md"))) names.push(entry.name);
  }
  return names.sort();
}

function resolveDestination(args) {
  const home = os.homedir();
  switch (args.target) {
    case "antigravity-global":
      return path.join(home, ".gemini", "config", "skills");
    case "workspace":
      return path.join(path.resolve(args.workspace), ".agents", "skills");
    case "codex":
      return process.env.CODEX_HOME
        ? path.join(process.env.CODEX_HOME, "skills")
        : path.join(home, ".codex", "skills");
    case "claude":
      return path.join(home, ".claude", "skills");
    case "cursor":
      return path.join(home, ".cursor", "skills");
    case "custom":
      if (!args.dest) throw new Error("--target custom requires --dest <dir>");
      return path.resolve(args.dest);
    default:
      throw new Error(
        `Missing or unsupported --target "${args.target || ""}". Run with --help to see presets.`
      );
  }
}

async function readPackageVersion() {
  try {
    return JSON.parse(await readFile(path.join(REPO_ROOT, "package.json"), "utf8")).version || "unknown";
  } catch {
    return "unknown";
  }
}

function timestampSlug() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function pathsOverlap(a, b) {
  const within = (parent, child) => {
    const relative = path.relative(parent, child);
    return relative === "" || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep));
  };
  return within(a, b) || within(b, a);
}

async function canonicalLocation(file) {
  const parent = path.dirname(file);
  if (parent === file) return realpath(file);
  if (await entryAt(parent)) return path.join(await realpath(parent), path.basename(file));
  return path.join(await canonicalLocation(parent), path.basename(file));
}

async function readTextFile(file) {
  const stat = await entryAt(file);
  if (stat && !stat.isFile()) throw new Error("Expected a regular file: " + file);
  return { stat, text: stat ? await readFile(file, "utf8") : "" };
}

function stageText(changes, file, original, content, label) {
  if (content === null ? !original.stat : original.stat && content === original.text) return;
  changes.push({
    file,
    present: Boolean(original.stat),
    expected: original.stat,
    backupLabel: label,
    stage: content === null ? null : (next) => writeFile(next, content, { encoding: "utf8", mode: original.stat?.mode }),
    action: content === null ? "remove" : "write",
  });
}

function updateRules(current, router) {
  const begin = current.indexOf(ROUTER_BEGIN);
  const end = current.indexOf(ROUTER_END);
  const hasBlock = begin !== -1 || end !== -1;
  if (hasBlock && (begin === -1 || end < begin ||
      current.indexOf(ROUTER_BEGIN, begin + 1) !== -1 ||
      current.indexOf(ROUTER_END, end + 1) !== -1)) {
    throw new Error("Expected exactly one complete SE Skills router block");
  }

  const newline = current.includes("\r\n") ? "\r\n" : "\n";
  const managedSpacing = !hasBlock || /^\r?\n<!-- SE-SKILLS-APPENDED -->\r?\n/.test(current.slice(begin + ROUTER_BEGIN.length));
  const afterBlock = end + ROUTER_END.length;
  if (!router) {
    if (!hasBlock) return current;
    const prefix = current.slice(0, begin);
    const suffix = current.slice(afterBlock);
    return managedSpacing
      ? prefix.replace(/(?:\r?\n){2}$/, "") + suffix.replace(/^\r?\n/, "")
      : prefix + suffix;
  }

  const body = router.trimEnd().replace(/\r?\n/g, newline);
  const block = [ROUTER_BEGIN, ...(managedSpacing ? [ROUTER_APPENDED] : []), body, ROUTER_END].join(newline);
  if (hasBlock) return current.slice(0, begin) + block + current.slice(afterBlock);
  return current + (current ? newline.repeat(2) : "") + block + newline;
}

async function planRouters(args, destRoot, available, installed, changes) {
  const routerFile = path.join(path.dirname(destRoot), "SKILL_ROUTER.md");
  const registryFile = path.join(destRoot, ".se-skills-rules.json");
  const registry = await readTextFile(registryFile);
  const stored = registry.stat ? JSON.parse(registry.text) : [];
  if (!Array.isArray(stored) || stored.some((value) => typeof value !== "string" || !value)) {
    throw new Error("Invalid wired rules registry: " + registryFile);
  }

  const template = await readFile(BOOTSTRAP_ROUTER_SRC, "utf8");
  const router = installed.size ? renderRouter(template, available, installed) : null;
  const routerStat = await entryAt(routerFile);
  if (routerStat?.isFile() || args.withBootstrap) {
    const original = await readTextFile(routerFile);
    const managed = /^# Software Engineering Skills(?: v[\d.]+)? — Lightweight Session Router(?:\r?\n|$)/.test(original.text);
    if (managed || (args.withBootstrap && !args.uninstall)) {
      stageText(changes, routerFile, original, router, "SKILL_ROUTER.md");
    }
  }

  const recorded = new Set(stored.map((file) => path.resolve(destRoot, file)));
  const explicit = args.wireRules ? path.resolve(args.workspace, args.wireRules) : null;
  if (explicit) recorded.add(explicit);
  // Adopt blocks written by older versions in the usual workspace rules files.
  const candidates = new Set(recorded);
  if (args.target === "workspace") {
    for (const name of ["AGENTS.md", "CLAUDE.md", "GEMINI.md"]) {
      const file = path.resolve(args.workspace, name);
      if ((await entryAt(file))?.isFile()) candidates.add(file);
    }
  }

  const wired = [];
  for (const file of candidates) {
    const original = await readTextFile(file);
    const hasBlock = original.text.includes(ROUTER_BEGIN) || original.text.includes(ROUTER_END);
    if (!hasBlock && (file !== explicit || args.uninstall)) continue;
    const updated = updateRules(original.text, router);
    const label = "rules-" + path.basename(file);
    const backupLabel = changes.some((change) => change.backupLabel === label) ? changes.length + "-" + label : label;
    stageText(changes, file, original, updated, backupLabel);
    if (router) wired.push(path.relative(destRoot, file));
  }
  const registryContent = wired.length ? JSON.stringify(wired, null, 2) + "\n" : null;
  stageText(changes, registryFile, registry, registryContent, null);
}

async function install(args, destRoot, available, selected) {
  const changes = [];
  const conflicts = [];
  const installed = new Set();
  const version = await readPackageVersion();

  for (const name of available) {
    const file = path.join(destRoot, name);
    const current = await entryAt(file);
    const ours = current?.isDirectory() && await exists(path.join(file, INSTALL_MARKER));
    if (ours && await exists(path.join(file, "SKILL.md"))) installed.add(name);
    if (!selected.has(name)) continue;
    if (current && (!ours && !args.force || current.isSymbolicLink())) {
      conflicts.push(file);
      continue;
    }
    if (args.uninstall) {
      installed.delete(name);
      if (current) changes.push({ file, skill: name, present: true, expected: current, backupLabel: name, stage: null, action: "remove" });
      continue;
    }
    installed.add(name);
    changes.push({
      file,
      skill: name,
      present: Boolean(current),
      expected: current,
      backupLabel: name,
      action: current ? "replace" : "install",
      stage: async (next) => {
        await cp(path.join(SKILLS_SRC, name), next, {
          recursive: true,
          filter: (source) => ![".DS_Store", "Thumbs.db", "node_modules"].includes(path.basename(source)),
        });
        const marker = { suite: "software-engineering-skills", version, skill: name, installedAt: new Date().toISOString() };
        await writeFile(path.join(next, INSTALL_MARKER), JSON.stringify(marker, null, 2) + "\n", "utf8");
      },
    });
  }
  if (conflicts.length) {
    throw new Error("Refusing to change skill paths not installed by this tool or symbolic links:\n" +
      conflicts.map((file) => "  - " + file).join("\n") +
      "\nUse --force to replace regular user-owned skill paths.");
  }

  await planRouters(args, destRoot, available, installed, changes);
  const backupRoot = args.backup ? path.join(path.dirname(destRoot), ".skill-backups", timestampSlug() + "-" + randomUUID().slice(0, 8)) : null;
  const plannedLocations = [];
  const source = await realpath(SKILLS_SRC);
  const backupLocation = backupRoot && await canonicalLocation(backupRoot);
  for (const change of changes) {
    const location = await canonicalLocation(change.file);
    if (pathsOverlap(location, source) ||
        pathsOverlap(location, installLockPath(destRoot)) ||
        (backupLocation && pathsOverlap(location, backupLocation)) ||
        plannedLocations.some((other) => pathsOverlap(location, other))) {
      throw new Error("Overlapping installer paths: " + change.file);
    }
    plannedLocations.push(location);
  }

  if (!args.dryRun) await applyTransaction(changes, backupRoot);
  for (const change of changes) {
    if (backupRoot && change.present && change.backupLabel) {
      console.log("  [backup] " + change.backupLabel + " -> " + path.join(backupRoot, change.backupLabel));
    }
    const target = change.skill ? change.skill + " -> " + change.file : change.file;
    console.log("  [" + change.action + "] " + target);
  }
  if (args.withBootstrap && !args.wireRules && !args.uninstall) {
    console.log("  To embed the router in your agent rules, pass --wire-rules AGENTS.md (or CLAUDE.md / GEMINI.md).");
  }
  console.log("Done: " + selected.size + " skill(s) processed.");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return printHelp();

  const available = await discoverSkills();
  if (args.list) {
    console.log("Available skills (" + available.length + "):");
    for (const name of available) console.log("  - " + name);
    return;
  }

  const selected = new Set(args.skills.length ? args.skills : available);
  for (const name of selected) {
    if (!available.includes(name)) {
      throw new Error('Unknown skill "' + name + '". Available: ' + available.join(", "));
    }
  }
  const destination = path.resolve(resolveDestination(args));
  const destinationEntry = await entryAt(destination);
  if (destinationEntry && !destinationEntry.isDirectory()) throw new Error("Expected a skills directory: " + destination);
  const destRoot = await canonicalLocation(destination);
  if (pathsOverlap(destRoot, await realpath(SKILLS_SRC))) throw new Error("Cannot install into the source skills tree");
  if (args.wireRules) await readTextFile(path.resolve(args.workspace, args.wireRules));

  const mode = args.uninstall ? "Uninstall" : "Install";
  console.log(mode + " target: " + destRoot + (args.dryRun ? " (DRY RUN)" : ""));
  const action = () => install(args, destRoot, available, selected);
  if (args.dryRun) await action();
  else await withInstallLock(destRoot, action);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
