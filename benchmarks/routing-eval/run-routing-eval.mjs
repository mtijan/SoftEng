#!/usr/bin/env node
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontmatter } from "../../skills/write-and-eval-skill/scripts/lint-skills.mjs";
import { parseRouterRow, routerReferences } from "../../scripts/lib/skill-router.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const SKILLS_DIR = path.join(REPO_ROOT, "skills");
const PROMPTS_PATH = path.join(__dirname, "prompts.json");
const ROUTER_PATH = path.join(
  SKILLS_DIR,
  "write-and-eval-skill",
  "assets",
  "bootstrap",
  "AGENTS_BOOTSTRAP.md"
);

const STOP_WORDS = new Set([
  "a", "an", "and", "any", "are", "as", "at", "be", "before", "by", "can", "do",
  "for", "from", "have", "help", "i", "if", "in", "into", "is", "it", "its",
  "me", "not", "of", "on", "only", "or", "our", "out", "so", "that", "the",
  "their", "them", "then", "this", "to", "use", "we", "what", "when", "where",
  "which", "with", "without", "you", "your", "just", "all", "new", "make",
]);

function parseArgs(argv) {
  const args = { json: false, exportBlind: null, gradeObserved: null, strict: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t === "-h" || t === "--help") args.help = true;
    else if (t === "--json") args.json = true;
    else if (t === "--strict") args.strict = true;
    else if (t === "--grade-observed" && argv[i + 1]) args.gradeObserved = argv[++i];
    else if (t === "--export-blind" && argv[i + 1]) args.exportBlind = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${t}`);
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node benchmarks/routing-eval/run-routing-eval.mjs [options]

Evaluates skill-selection clarity and router completeness across all skills:
  1. Verifies every skill in skills/ is mapped in AGENTS_BOOTSTRAP.md and covered in prompts.json
  2. Measures pairwise frontmatter description overlap to detect ambiguous triggers
  3. Runs a deterministic lexical/TF-IDF baseline matcher (single, paired, fast-path)
  4. Optionally exports a blind prompt sheet for live-agent routing trials (--export-blind <file>)

Options:
  --strict                 Fail on Fast Path errors, recall < 0.90, or overlap warnings
  --json                   Output machine-readable JSON report
  --export-blind <file>    Write an anonymized live-agent routing trial Markdown sheet
  --grade-observed <file>  Grade recorded skill activations from a live trial
  -h, --help               Show this help message`);
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[`'"()[\]{}:;.,!?/\\]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function jaccard(setA, setB) {
  let inter = 0;
  for (const item of setA) {
    if (setB.has(item)) inter += 1;
  }
  const union = setA.size + setB.size - inter;
  return union === 0 ? 0 : Number((inter / union).toFixed(3));
}

function isFastPathPrompt(prompt) {
  return /^\s*(?:please\s+)?(?:(?:fix|correct)\s+(?:(?:a|the)\s+)?(?:typo|capitalization)|rename\s+the\s+private|change\s+[^.!?]*\b(?:default\s+port\s+constant|comment\s+wording))\b/i.test(prompt);
}

async function loadSkillsMetadata() {
  const entries = await readdir(SKILLS_DIR, { withFileTypes: true });
  const names = entries.filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort();
  const skills = [];

  for (const name of names) {
    const content = await readFile(path.join(SKILLS_DIR, name, "SKILL.md"), "utf8");
    const fm = parseFrontmatter(content);
    const routerHint = `${name.replace(/-/g, " ")} ${fm?.description || ""}`;
    skills.push({
      name,
      description: fm?.description || "",
      tokens: tokenize(routerHint),
      tokenSet: new Set(tokenize(routerHint)),
    });
  }
  return skills;
}

function buildIdf(skills) {
  const df = new Map();
  for (const s of skills) {
    for (const tok of s.tokenSet) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
  }
  const idf = new Map();
  const n = skills.length;
  for (const [tok, count] of df.entries()) {
    idf.set(tok, Math.log((n + 1) / (count + 1)) + 1);
  }
  return idf;
}

function rankSkillsForPrompt(prompt, skills, idf, routerLinesBySkill) {
  const pTokens = new Set(tokenize(prompt));
  return skills
    .map((skill) => {
      const combined = new Set([...skill.tokenSet, ...(routerLinesBySkill.get(skill.name) || [])]);
      let score = 0;
      for (const tok of pTokens) {
        if (combined.has(tok)) {
          score += idf.get(tok) || 1.5;
        } else {
          // Prefix stem match (e.g., migrate/migration, review/reviewing)
          for (const st of combined) {
            if (tok.length >= 5 && st.length >= 5 && (st.startsWith(tok.slice(0, 5)) || tok.startsWith(st.slice(0, 5)))) {
              score += (idf.get(st) || 1.2) * 0.6;
              break;
            }
          }
        }
      }
      return { name: skill.name, score: Number(score.toFixed(3)) };
    })
    .sort((a, b) => b.score - a.score);
}

async function exportBlindSheet(filePath, cases) {
  const lines = [
    "# Live Agent Skill-Routing Evaluation Sheet (Blind)",
    "",
    "Run each prompt in a fresh session where all installed skills are exposed by `name` + `description`. Record the skills actually loaded in order, whether the task took the Fast Path, and whether it reached a follow-up phase. Use `--grade-observed` with the recorded JSON.",
    "",
    "| Case | Prompt | Activated Skills in Order | Fast Path | Follow-Up Applicable | Notes |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const c of cases) {
    lines.push(`| ${c.id} | ${c.prompt.replace(/\|/g, "\\|")} | | | | |`);
  }
  const outAbs = path.resolve(filePath);
  await mkdir(path.dirname(outAbs), { recursive: true });
  await writeFile(outAbs, `${lines.join("\n")}\n`, "utf8");
  return outAbs;
}

async function gradeObserved(file, cases, skillNames) {
  const { observations } = JSON.parse(await readFile(path.resolve(file), "utf8"));
  if (!Array.isArray(observations) || !observations.length) throw new Error("Provide at least one routing observation");
  const casesById = new Map(cases.map((c) => [c.id, c]));
  const seen = new Set();
  const results = [];
  for (const observation of observations) {
    const { id, activatedSkills, fastPath, followUpApplicable = false } = observation ?? {};
    const expected = casesById.get(id);
    if (!expected || seen.has(id) || !Array.isArray(activatedSkills) ||
        activatedSkills.some((name) => typeof name !== "string" || !name) ||
        typeof fastPath !== "boolean" || typeof followUpApplicable !== "boolean") {
      throw new Error(`Invalid or duplicate routing observation: ${id}`);
    }
    seen.add(id);
    const isFastPath = expected.expectedPrimary === "fast-path";
    const eligibleFollowUps = expected.expectedFollowUp ?? [];
    if (followUpApplicable && !eligibleFollowUps.length) {
      throw new Error(`Observation ${id} has no eligible follow-up in the rubric`);
    }
    const primaryMatched = isFastPath
      ? fastPath && !activatedSkills.some((name) => skillNames.has(name))
      : !fastPath && activatedSkills[0] === expected.expectedPrimary;
    const followUpMatched = followUpApplicable
      ? activatedSkills.slice(1).some((name) => eligibleFollowUps.includes(name))
      : null;
    const forbidden = activatedSkills.filter((name) => (expected.forbiddenSkills ?? []).includes(name));
    results.push({ id, primaryMatched, followUpMatched, forbidden, passed: primaryMatched && followUpMatched !== false && !forbidden.length });
  }
  return {
    graded: results.length,
    totalCases: cases.length,
    primaryHits: results.filter((r) => r.primaryMatched).length,
    followUpHits: results.filter((r) => r.followUpMatched === true).length,
    followUpCases: results.filter((r) => r.followUpMatched !== null).length,
    forbiddenCases: results.filter((r) => r.forbidden.length).length,
    passed: results.every((r) => r.passed),
    results,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return printHelp();

  const skills = await loadSkillsMetadata();
  const skillNames = new Set(skills.map((s) => s.name));
  const routerText = await readFile(ROUTER_PATH, "utf8");
  const promptBundle = JSON.parse(await readFile(PROMPTS_PATH, "utf8"));
  const cases = promptBundle.cases || [];

  if (args.exportBlind) {
    if (args.gradeObserved) throw new Error("Choose either --export-blind or --grade-observed");
    const out = await exportBlindSheet(args.exportBlind, cases);
    console.log(`Exported blind live-routing sheet (${cases.length} prompts) to: ${out}`);
    return;
  }

  const errors = [];
  const warnings = [];

  // 1. Router and prompt coverage checks
  const routerLinesBySkill = new Map();
  const routes = new Map();
  for (const line of routerText.split(/\r?\n/)) {
    const row = parseRouterRow(line);
    if (!row) continue;
    const companions = routerReferences(row.companions);
    if (routes.has(row.primary)) errors.push(`Duplicate primary router entry: ${row.primary}`);
    routes.set(row.primary, companions);
    for (const name of [row.primary, ...companions]) {
      if (skillNames.has(name)) {
        const existing = routerLinesBySkill.get(name) || new Set();
        for (const tok of tokenize(line)) existing.add(tok);
        routerLinesBySkill.set(name, existing);
      } else {
        errors.push(`Router entry for ${row.primary} references unknown skill "${name}"`);
      }
    }
  }

  for (const s of skills) {
    if (!routes.has(s.name)) {
      errors.push(`Skill "${s.name}" is missing a primary route in AGENTS_BOOTSTRAP.md`);
    }
    const covered = cases.some((c) => c.expectedPrimary === s.name);
    if (!covered) {
      errors.push(`Skill "${s.name}" has no primary routing prompt in prompts.json`);
    }
  }

  let followUpCases = 0;
  let followUpHits = 0;
  let forbiddenRouteCases = 0;
  for (const c of cases) {
    if (c.expectedPrimary !== "fast-path" && !skillNames.has(c.expectedPrimary)) {
      errors.push(`Prompt ${c.id} references unknown expectedPrimary "${c.expectedPrimary}"`);
    }
    for (const f of [...(c.expectedFollowUp || []), ...(c.forbiddenSkills || [])]) {
      if (!skillNames.has(f)) errors.push(`Prompt ${c.id} references unknown skill "${f}"`);
    }
    const companions = routes.get(c.expectedPrimary) ?? [];
    if (c.expectedFollowUp?.length) {
      followUpCases += 1;
      const missing = c.expectedFollowUp.filter((name) => !companions.includes(name));
      if (!missing.length) followUpHits += 1;
      else errors.push(`Prompt ${c.id} expects follow-up routes missing from ${c.expectedPrimary}: ${missing.join(", ")}`);
    }
    const forbidden = [c.expectedPrimary, ...companions].filter((name) => c.forbiddenSkills?.includes(name));
    if (forbidden.length) {
      forbiddenRouteCases += 1;
      errors.push(`Prompt ${c.id} has forbidden skills in its declared route: ${forbidden.join(", ")}`);
    }
  }

  // 2. Pairwise frontmatter description overlap audit
  const highOverlaps = [];
  for (let i = 0; i < skills.length; i += 1) {
    for (let j = i + 1; j < skills.length; j += 1) {
      const sim = jaccard(skills[i].tokenSet, skills[j].tokenSet);
      if (sim >= 0.45) {
        highOverlaps.push({ a: skills[i].name, b: skills[j].name, jaccard: sim });
        warnings.push(`High description overlap (${sim}) between ${skills[i].name} and ${skills[j].name}`);
      }
    }
  }

  // 3. Deterministic lexical/router baseline matcher
  const idf = buildIdf(skills);
  let top1Hits = 0;
  let top3Hits = 0;
  let fastPathHits = 0;
  let fastPathTotal = 0;
  let fastPathFalsePositives = 0;
  let forbiddenPrimaryCases = 0;
  let skillCasesTotal = 0;
  const misses = [];
  const top1Misses = [];
  const categoryCount = (name) => cases.filter((c) => c.category === name).length;

  for (const c of cases) {
    const fastPath = isFastPathPrompt(c.prompt);
    if (c.expectedPrimary === "fast-path") {
      fastPathTotal += 1;
      if (fastPath) {
        fastPathHits += 1;
      } else {
        misses.push({ id: c.id, expected: "fast-path", top3: ["unmatched"] });
        if (args.strict) errors.push(`Prompt ${c.id} missed the Fast Path`);
      }
      continue;
    }

    skillCasesTotal += 1;
    if (fastPath) {
      fastPathFalsePositives += 1;
      if (args.strict) errors.push(`Prompt ${c.id} incorrectly took the Fast Path`);
    }
    const ranked = rankSkillsForPrompt(c.prompt, skills, idf, routerLinesBySkill);
    const top1 = ranked[0]?.name;
    const top3 = ranked.slice(0, 3).map((r) => r.name);
    if (c.forbiddenSkills?.includes(top1)) {
      forbiddenPrimaryCases += 1;
      if (args.strict) errors.push(`Prompt ${c.id} ranked forbidden skill "${top1}" first`);
    }

    if (top1 === c.expectedPrimary) top1Hits += 1;
    else top1Misses.push({ id: c.id, category: c.category, expected: c.expectedPrimary, top1 });
    if (top3.includes(c.expectedPrimary)) top3Hits += 1;
    else misses.push({ id: c.id, expected: c.expectedPrimary, top3 });
  }

  const top1Accuracy = skillCasesTotal ? Number((top1Hits / skillCasesTotal).toFixed(4)) : 0;
  const top3Recall = skillCasesTotal ? Number((top3Hits / skillCasesTotal).toFixed(4)) : 0;
  const fastPathAccuracy = fastPathTotal ? Number((fastPathHits / fastPathTotal).toFixed(4)) : 1;

  if (args.strict && top3Recall < 0.9) {
    errors.push(`Lexical top-3 recall (${top3Recall}) fell below strict threshold 0.90`);
  }

  const observed = args.gradeObserved ? await gradeObserved(args.gradeObserved, cases, skillNames) : null;
  const passed = errors.length === 0 && (!args.strict || warnings.length === 0) && (observed?.passed ?? true);
  const summary = {
    passed,
    skillCount: skills.length,
    totalPrompts: cases.length,
    skillPrompts: skillCasesTotal,
    fastPathPrompts: fastPathTotal,
    standardPathPrompts: categoryCount("standard-path"),
    escalationPrompts: categoryCount("escalation"),
    lexicalBaseline: {
      top1Hits,
      top1Accuracy,
      top3Hits,
      top3Recall,
      fastPathHits,
      fastPathAccuracy,
      fastPathFalsePositives,
      forbiddenPrimaryCases,
    },
    declaredRoutes: { followUpHits, followUpCases, forbiddenRouteCases },
    ...(observed ? { observed } : {}),
    highOverlaps,
    misses,
    top1Misses,
    errors,
    warnings,
  };

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`Skill-Routing Static Audit: ${passed ? "PASS" : "FAIL"}`);
    console.log(
      `Skills covered: ${skills.length}/${skills.length} | Prompts: ${cases.length} ` +
        `(${skillCasesTotal} skill, incl. ${summary.standardPathPrompts} standard-path and ${summary.escalationPrompts} escalation, + ${fastPathTotal} fast-path)`
    );
    console.log(
      `Lexical descriptor baseline: Top-1 ${top1Hits}/${skillCasesTotal} (${(top1Accuracy * 100).toFixed(1)}%) | ` +
        `Top-3 ${top3Hits}/${skillCasesTotal} (${(top3Recall * 100).toFixed(1)}%) | ` +
        `Fast-Path ${fastPathHits}/${fastPathTotal} (${(fastPathAccuracy * 100).toFixed(1)}%)`
    );
    console.log(`High description overlaps (>=0.45 Jaccard): ${highOverlaps.length}`);
    console.log(`Declared follow-up routes: ${followUpHits}/${followUpCases} | Forbidden routes: ${forbiddenRouteCases}`);
    console.log(`Fast Path false positives: ${fastPathFalsePositives} | Forbidden Top-1 matches: ${forbiddenPrimaryCases}`);
    if (observed) {
      console.log(`Observed routing: primary ${observed.primaryHits}/${observed.graded} | follow-up ${observed.followUpHits}/${observed.followUpCases} | forbidden cases: ${observed.forbiddenCases} | coverage: ${observed.graded}/${observed.totalCases}`);
      for (const result of observed.results.filter((r) => !r.passed)) {
        console.log(`  - ${result.id}: primary=${result.primaryMatched}, follow-up=${result.followUpMatched}, forbidden=[${result.forbidden.join(", ")}]`);
      }
    }
    if (misses.length) {
      console.log("\nBaseline misses (expected skill not in top 3):");
      for (const m of misses) console.log(`  - ${m.id}: expected ${m.expected}, got [${m.top3.join(", ")}]`);
    }
    const nearMisses = top1Misses.filter((m) => !misses.some((x) => x.id === m.id));
    if (nearMisses.length) {
      console.log("\nTop-1 misses (expected skill ranked 2nd or 3rd):");
      for (const m of nearMisses) console.log(`  - ${m.id} [${m.category}]: expected ${m.expected}, ranked ${m.top1} first`);
    }
    if (errors.length) {
      console.log("\nErrors:");
      for (const e of errors) console.log(`  - ${e}`);
    }
    if (warnings.length) {
      console.log("\nWarnings:");
      for (const w of warnings) console.log(`  - ${w}`);
    }
  }

  if (!passed) process.exit(1);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
