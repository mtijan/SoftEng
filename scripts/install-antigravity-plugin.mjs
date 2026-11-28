#!/usr/bin/env node
// Builds and installs the Antigravity-only "softwareskill" plugin with
// prefixed, lifecycle-ordered skill names (00-16) without modifying the
// repository source skills/ or se-skills-bundle/ used by Codex.
import { cp, mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SKILLS_SRC = path.join(REPO_ROOT, "skills");
const BOOTSTRAP_ROUTER_SRC = path.join(
  SKILLS_SRC,
  "write-and-eval-skill",
  "assets",
  "bootstrap",
  "AGENTS_BOOTSTRAP.md"
);

const ORDERED_SKILLS = [
  { order: "01", source: "grill-requirements", phase: "Discovery", next: "02" },
  { order: "02", source: "domain-and-spec", phase: "Specification", next: "03" },
  { order: "03", source: "design-architecture", phase: "Architecture", next: "04 / 05 / 06" },
  { order: "04", source: "api-and-interface-design", phase: "API & Interfaces", next: "05 / 06" },
  { order: "05", source: "security-hardening", phase: "Security", next: "06 / 08" },
  { order: "06", source: "spec-to-plan", phase: "Planning", next: "07 / 08" },
  { order: "07", source: "git-worktree-and-slices", phase: "Workspace", next: "08" },
  { order: "08", source: "tdd-implement", phase: "Execution", next: "10" },
  { order: "09", source: "diagnose-bug", phase: "Debugging", next: "08 / 13" },
  { order: "10", source: "review-and-verify", phase: "Verification", next: "11" },
  { order: "11", source: "exploratory-qa", phase: "QA", next: "12 / 09" },
  { order: "12", source: "release-and-ops", phase: "Release", next: "13" },
  { order: "13", source: "compound-learnings", phase: "Learning", next: "16" },
  { order: "14", source: "improve-architecture", phase: "Maintenance", next: "03" },
  { order: "15", source: "docs-portal-and-drift", phase: "Documentation", next: "10" },
  { order: "16", source: "agent-handoff", phase: "Handoff", next: "None" },
  { order: "17", source: "write-and-eval-skill", phase: "Meta-Skill", next: "10" },
];

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="SoftwareSkill">
  <rect x="12" y="12" width="104" height="104" rx="22" fill="#0F172A" stroke="#38BDF8" stroke-width="5"/>
  <path d="M46 44 L30 64 L46 84" fill="none" stroke="#38BDF8" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M82 44 L98 64 L82 84" fill="none" stroke="#38BDF8" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M70 38 L58 90" fill="none" stroke="#F8FAFC" stroke-width="8" stroke-linecap="round"/>
</svg>
`;

function parseArgs(argv) {
  const args = {
    dest: path.join(os.homedir(), ".gemini", "config", "plugins", "softwareskill"),
    prefix: "softwareskill",
    includeWorkflowSkill: true,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    const hasValue = argv[i + 1] && !argv[i + 1].startsWith("--");
    if (token === "-h" || token === "--help") args.help = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--no-workflow-skill") args.includeWorkflowSkill = false;
    else if (token === "--dest" && hasValue) args.dest = path.resolve(argv[++i]);
    else if (token === "--prefix" && hasValue) args.prefix = argv[++i].trim();
    else throw new Error(`Unknown or incomplete argument: ${token}`);
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(args.prefix)) {
    throw new Error(`Invalid --prefix "${args.prefix}": must be lowercase kebab-case`);
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node scripts/install-antigravity-plugin.mjs [options]

Builds and installs the Antigravity-only "softwareskill" plugin with
prefixed, lifecycle-ordered skill names (00-17). Leaves source skills/,
se-skills-bundle/, and Codex installations untouched.

Options:
  --dest <dir>          Plugin install directory (default: ~/.gemini/config/plugins/softwareskill)
  --prefix <prefix>     Skill name prefix (default: softwareskill)
  --no-workflow-skill   Skip generating the 00-workflow guide skill
  --dry-run             Print planned skill mappings without writing files
  -h, --help            Show this help message`);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rewriteSkillNames(text, nameMap) {
  const keys = Array.from(nameMap.keys()).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(?<![a-z0-9-])(${keys.map(escapeRegExp).join("|")})(?![a-z0-9-])`, "g");
  return text.replace(pattern, (match) => nameMap.get(match) || match);
}

async function readVersion() {
  try {
    const pkg = JSON.parse(await readFile(path.join(REPO_ROOT, "package.json"), "utf8"));
    return pkg.version || "2.4.0";
  } catch {
    return "2.4.0";
  }
}

async function validateSourceSkills() {
  const entries = await readdir(SKILLS_SRC, { withFileTypes: true });
  const actual = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort();
  const mapped = ORDERED_SKILLS.map((item) => item.source).sort();

  const missingInMap = actual.filter((name) => !mapped.includes(name));
  const missingOnDisk = mapped.filter((name) => !actual.includes(name));
  if (missingInMap.length || missingOnDisk.length) {
    throw new Error(
      `Skill order map is out of sync. Unmapped: [${missingInMap.join(", ")}], missing: [${missingOnDisk.join(", ")}]`
    );
  }
}

async function rewriteMarkdownTree(dir, nameMap) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await rewriteMarkdownTree(fullPath, nameMap);
    } else if (entry.name.endsWith(".md")) {
      const original = await readFile(fullPath, "utf8");
      const updated = rewriteSkillNames(original, nameMap);
      if (updated !== original) {
        await writeFile(fullPath, updated, "utf8");
      }
    }
  }
}

function buildWorkflowSkillMarkdown(prefix, nameMap) {
  const workflowName = `${prefix}-00-workflow`;
  const rows = ORDERED_SKILLS.map((item) => {
    const target = nameMap.get(item.source);
    return `| \`${item.order}\` | \`/${target}\` | ${item.phase} | ${item.next} |`;
  }).join("\n");

  const ref = (source) => `\`/${nameMap.get(source)}\``;

  return `---
name: ${workflowName}
description: >-
  Show the ordered SoftwareSkill lifecycle (01-17), evaluate the Fast Path,
  and recommend the exact skill sequence to run for the user's current
  engineering stage. Use when starting a project, choosing which
  ${prefix} skill to run next, or checking the end-to-end delivery workflow.
---

# SoftwareSkill Workflow Order (01-17)

Use this guide to pick the minimum ordered sequence of skills for the current engineering task instead of loading all skills at once.

## Step 0: Fast Path Check
Skip the multi-step pipeline and implement directly (then run real verification checks) only when **all** hold:
- Touches at most 1-2 files with no public interface, schema, auth rule, or \`FR\`/\`NFR\` contract change.
- User intent is unambiguous (typo, copy edit, config tweak, requested rename, obvious one-line fix).
- No production data, deployment, or external service mutation is involved.

## Step 1: Standard Path Check
For a contained change with clear intent that extends an existing module or pattern, run only ${ref("tdd-implement")} -> ${ref("review-and-verify")}. Before coding, ask at most three questions that would change the code and write a Mini-Spec: goal, out of scope, 1-5 pass/fail acceptance criteria, applicable failure cases, files to touch, and verification commands. The Mini-Spec is the contract.

Escalate to the full pipeline as soon as any of these appears, even mid-task: tenant scope, authorization, or auth/session changes; personal data, secrets, payments, or money; a schema change that is not purely additive or needs a backfill; a new or incompatibly changed public API; a new dependency, external service, or second module; more than ~5 acceptance criteria or ~10 files; or an open product decision. Bugs always start with ${ref("diagnose-bug")}.

## Ordered Skill Pipeline

| Step | Slash Command | Phase | Typical Next |
| --- | --- | --- | --- |
${rows}

## Common Task Chains
- **New feature / greenfield:** ${ref("grill-requirements")} -> ${ref("domain-and-spec")} -> ${ref("design-architecture")} -> ${ref("api-and-interface-design")} -> ${ref("spec-to-plan")} -> ${ref("tdd-implement")} -> ${ref("review-and-verify")} -> ${ref("exploratory-qa")} -> ${ref("release-and-ops")}
- **Web frontend / browser UI slice:** ${ref("tdd-implement")} (+ \`modern-web-guidance\` when installed) -> ${ref("review-and-verify")} -> ${ref("exploratory-qa")}
- **Public API / multi-tenant hardening:** ${ref("api-and-interface-design")} -> ${ref("security-hardening")} -> ${ref("tdd-implement")} -> ${ref("review-and-verify")}
- **Bugfix / regression:** ${ref("diagnose-bug")} -> ${ref("tdd-implement")} -> ${ref("review-and-verify")} -> ${ref("compound-learnings")}
- **Parallel slices:** ${ref("spec-to-plan")} -> ${ref("git-worktree-and-slices")} -> ${ref("tdd-implement")} -> ${ref("review-and-verify")}
- **Architecture cleanup:** ${ref("improve-architecture")} -> ${ref("design-architecture")} -> ${ref("tdd-implement")}
- **Docs & session handoff:** ${ref("docs-portal-and-drift")} / ${ref("agent-handoff")}

## How to Respond
1. Inspect existing workspace context (\`README.md\`, \`STATE.md\`, \`docs/\`, git status) to see which steps are already done.
2. When starting a new software project, or a feature with no established specs/contracts that does not qualify for the Standard Path, start with ${ref("grill-requirements")} so the agent interviews the user in staged clusters (business/tenancy, flows/UX, stack/data/auth/integrations, NFRs/deployment/docs profile) before architecture or coding.
3. Recommend only the next 1-3 ordered \`/${prefix}-XX-...\` commands needed for the user's goal, with a one-line reason per step.
4. Ask whether the user wants to start the first recommended skill immediately.

## Anti-Patterns
- Never load all 17 skills at once when only one phase is needed.
- Never force discovery or specification ceremony on a Fast Path or Standard Path change.
- Never stay on the Standard Path after an escalation trigger appears.
- Never authorize code edits, merges, or deployments from a workflow-routing answer alone.
`;
}

function buildPluginManifest(version, prefix, nameMap, includeWorkflowSkill) {
  const workflowCmd = includeWorkflowSkill
    ? `/${prefix}-00-workflow`
    : `/${nameMap.get("grill-requirements")}`;
  return {
    $schema: "https://antigravity.google/schemas/v1/plugin.json",
    name: "softwareskill",
    displayName: "SoftwareSkill",
    version,
    description:
      "Ordered software engineering lifecycle skills (00-17) covering discovery, specs, architecture, APIs, security, planning, TDD, debugging, QA, and release.",
    logo: "assets/logo.svg",
    suggestedPrompts: [
      `${workflowCmd} Inspect this workspace and recommend the exact skill sequence to run next`,
      `/${nameMap.get("grill-requirements")} Clarify requirements and edge cases for a new feature`,
      `/${nameMap.get("spec-to-plan")} Break existing specs into vertical slice tickets and STATE.md`,
    ],
    author: "SoftwareSkill",
    keywords: [
      "software-engineering",
      "workflow",
      "requirements",
      "architecture",
      "security",
      "tdd",
      "debugging",
      "qa",
      "release",
    ],
  };
}

function buildPluginReadme(version, prefix, nameMap, includeWorkflowSkill) {
  const lines = [
    `# SoftwareSkill (Antigravity Plugin v${version})`,
    "",
    `Ordered suite of software engineering lifecycle skills packaged for Antigravity under the \`/${prefix}-XX-...\` slash-command naming convention.`,
    "",
    "## Slash Command Order",
    "",
    "| Step | Slash Command | Phase |",
    "| --- | --- | --- |",
  ];
  if (includeWorkflowSkill) {
    lines.push(`| \`00\` | \`/${prefix}-00-workflow\` | Workflow Guide & Phase Router |`);
  }
  for (const item of ORDERED_SKILLS) {
    lines.push(`| \`${item.order}\` | \`/${nameMap.get(item.source)}\` | ${item.phase} |`);
  }
  lines.push(
    "",
    "## Quick Usage",
    "",
    `Type \`/${prefix}-\` in Antigravity chat to view all skills in exact execution order.`
  );
  return `${lines.join("\n")}\n`;
}

async function buildRulesFile(prefix, nameMap, includeWorkflowSkill) {
  const template = await readFile(BOOTSTRAP_ROUTER_SRC, "utf8");
  const rewritten = rewriteSkillNames(template, nameMap);
  const intro = includeWorkflowSkill
    ? `For ordered lifecycle guidance or phase selection, invoke \`/${prefix}-00-workflow\`.\n\n`
    : "";
  return `${intro}${rewritten}`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return printHelp();

  await validateSourceSkills();
  const version = await readVersion();

  const nameMap = new Map();
  for (const item of ORDERED_SKILLS) {
    const targetName = `${args.prefix}-${item.order}-${item.source}`;
    if (targetName.length > 64) {
      throw new Error(`Generated skill name exceeds 64 chars: ${targetName}`);
    }
    nameMap.set(item.source, targetName);
  }

  console.log(`Target Antigravity plugin: ${args.dest}${args.dryRun ? " (DRY RUN)" : ""}`);
  if (args.includeWorkflowSkill) {
    console.log(`  [00] (generated) -> ${args.prefix}-00-workflow`);
  }
  for (const item of ORDERED_SKILLS) {
    console.log(`  [${item.order}] ${item.source} -> ${nameMap.get(item.source)}`);
  }
  if (args.dryRun) return;

  const parentDir = path.dirname(args.dest);
  await mkdir(parentDir, { recursive: true });

  // Stage outside the plugins directory so live filesystem watchers on Windows
  // do not hold handles during build or block installation.
  const stagingDir = await mkdtemp(path.join(os.tmpdir(), "softwareskill-agy-"));

  try {
    await mkdir(path.join(stagingDir, "assets"), { recursive: true });
    await mkdir(path.join(stagingDir, "rules"), { recursive: true });
    await mkdir(path.join(stagingDir, "skills"), { recursive: true });

    const manifest = buildPluginManifest(version, args.prefix, nameMap, args.includeWorkflowSkill);
    await writeFile(
      path.join(stagingDir, "plugin.json"),
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf8"
    );
    await writeFile(path.join(stagingDir, "assets", "logo.svg"), LOGO_SVG, "utf8");
    await writeFile(
      path.join(stagingDir, "README.md"),
      buildPluginReadme(version, args.prefix, nameMap, args.includeWorkflowSkill),
      "utf8"
    );
    await writeFile(
      path.join(stagingDir, "rules", "AGENTS.md"),
      await buildRulesFile(args.prefix, nameMap, args.includeWorkflowSkill),
      "utf8"
    );

    if (args.includeWorkflowSkill) {
      const workflowDir = path.join(stagingDir, "skills", `${args.prefix}-00-workflow`);
      await mkdir(workflowDir, { recursive: true });
      await writeFile(
        path.join(workflowDir, "SKILL.md"),
        buildWorkflowSkillMarkdown(args.prefix, nameMap),
        "utf8"
      );
    }

    for (const item of ORDERED_SKILLS) {
      const targetName = nameMap.get(item.source);
      const srcDir = path.join(SKILLS_SRC, item.source);
      const dstDir = path.join(stagingDir, "skills", targetName);
      await cp(srcDir, dstDir, {
        recursive: true,
        filter: (source) => {
          const base = path.basename(source);
          return ![".DS_Store", "Thumbs.db", "node_modules", ".installed-by-se-skills.json"].includes(base);
        },
      });
      await rewriteMarkdownTree(dstDir, nameMap);
    }

    await rm(args.dest, { recursive: true, force: true });
    await cp(stagingDir, args.dest, { recursive: true });
  } finally {
    await rm(stagingDir, { recursive: true, force: true });
  }

  const totalSkills = ORDERED_SKILLS.length + (args.includeWorkflowSkill ? 1 : 0);
  console.log(`Installed Antigravity plugin "softwareskill" v${version} (${totalSkills} skills).`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
