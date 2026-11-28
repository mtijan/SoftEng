#!/usr/bin/env node
import { readdir, readFile, writeFile, mkdir, mkdtemp, rm, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { performance } from "node:perf_hooks";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const SKILLS_DIR = path.join(REPO_ROOT, "skills");
const RUBRIC_PATH = path.join(__dirname, "rubric-matrix.json");
const RESULTS_PATH = path.join(__dirname, "results", "latest-benchmark.json");

const SCRIPTS = {
  validateSkills: path.join(REPO_ROOT, "scripts", "validate-skills.mjs"),
  installSkills: path.join(REPO_ROOT, "scripts", "install-skills.mjs"),
  scaffoldDocs: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "scaffold-docs.mjs"),
  validateCatalogs: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "validate-catalogs.mjs"),
  buildPortal: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "build-portal.mjs"),
  checkPortal: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "check-portal.mjs"),
  worktreeHelper: path.join(REPO_ROOT, "skills", "git-worktree-and-slices", "scripts", "worktree-helper.mjs"),
  s3FixtureTest: path.join(__dirname, "scenarios", "fixtures", "quota-service", "quota.test.mjs"),
  s7FixtureTest: path.join(__dirname, "scenarios", "fixtures", "task-service", "tasks.test.mjs"),
};

function parseArgs(argv) {
  const args = { runs: 3, write: true, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--no-write") args.write = false;
    else if (token === "--json") args.json = true;
    else if (token === "--runs" && argv[i + 1]) {
      args.runs = Math.max(1, Number.parseInt(argv[++i], 10) || 3);
    } else {
      throw new Error(`Unknown or incomplete argument: ${token}`);
    }
  }
  return args;
}

function printHelp() {
  console.log(`Usage: node benchmarks/run-benchmark.mjs [options]

Options:
  --runs <n>      Number of timed iterations per CLI operation (default: 3)
  --no-write      Do not write benchmarks/results/latest-benchmark.json
  --json          Output full JSON result to stdout
  -h, --help      Show this help message`);
}

async function runNode(args) {
  const t0 = performance.now();
  try {
    const res = await execFileAsync(process.execPath, args);
    return {
      code: 0,
      durationMs: Number((performance.now() - t0).toFixed(2)),
      stdout: res.stdout,
      stderr: res.stderr,
    };
  } catch (err) {
    return {
      code: err.code || 1,
      durationMs: Number((performance.now() - t0).toFixed(2)),
      stdout: err.stdout || "",
      stderr: err.stderr || err.message,
    };
  }
}

function round(n, decimals = 2) {
  return Number(n.toFixed(decimals));
}

function summarizeTimings(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return {
    runs: sorted.length,
    minMs: round(sorted[0]),
    medianMs: round(median),
    maxMs: round(sorted[sorted.length - 1]),
  };
}

function computeRubricStandings(rubric) {
  const totalWeight = rubric.dimensions.reduce((acc, d) => acc + d.weight, 0);
  if (totalWeight !== 100) {
    throw new Error(`Rubric weights must sum to 100, got ${totalWeight}`);
  }

  const standings = rubric.competitors.map((comp) => {
    let weightedSum = 0;
    let rawSum = 0;
    for (const dim of rubric.dimensions) {
      const score = dim.scores[comp.id];
      if (typeof score !== "number") {
        throw new Error(`Missing score for ${comp.id} on ${dim.id}`);
      }
      weightedSum += (score / 5) * dim.weight;
      rawSum += score;
    }
    return {
      id: comp.id,
      name: comp.name,
      repo: comp.repo,
      weightedScore100: round(weightedSum, 2),
      averageOutOf5: round(rawSum / rubric.dimensions.length, 2),
    };
  });

  standings.sort((a, b) => b.weightedScore100 - a.weightedScore100);

  const deltas = rubric.dimensions.map((dim) => {
    const ours = dim.scores["se-skills-v2"];
    const peerScores = Object.entries(dim.scores)
      .filter(([id]) => id !== "se-skills-v2")
      .map(([id, score]) => ({ id, score }))
      .sort((a, b) => b.score - a.score);
    const bestPeer = peerScores[0];
    return {
      dimensionId: dim.id,
      label: dim.label,
      weight: dim.weight,
      seSkillsV2: ours,
      bestPeerId: bestPeer.id,
      bestPeerScore: bestPeer.score,
      deltaVsBestPeer: round(ours - bestPeer.score, 2),
    };
  });

  return { totalWeight, dimensionCount: rubric.dimensions.length, standings, deltas };
}

function extractFrontmatterBytes(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(content);
  return match ? Buffer.byteLength(match[1], "utf8") : 0;
}

async function measureContextFootprint() {
  const entries = await readdir(SKILLS_DIR, { withFileTypes: true });
  const skillNames = entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
  const skills = [];

  for (const name of skillNames) {
    const skillDir = path.join(SKILLS_DIR, name);
    const skillMdPath = path.join(skillDir, "SKILL.md");
    const skillText = await readFile(skillMdPath, "utf8");
    const skillLines = skillText.split(/\r?\n/).length;
    const skillWords = skillText.trim().split(/\s+/).filter(Boolean).length;
    const skillBytes = Buffer.byteLength(skillText, "utf8");
    const frontmatterBytes = extractFrontmatterBytes(skillText);

    let refFiles = 0;
    let refBytes = 0;
    let refWords = 0;
    const refDir = path.join(skillDir, "references");
    try {
      await access(refDir);
      const refs = await readdir(refDir);
      for (const file of refs) {
        if (!file.endsWith(".md")) continue;
        const refText = await readFile(path.join(refDir, file), "utf8");
        refFiles += 1;
        refBytes += Buffer.byteLength(refText, "utf8");
        refWords += refText.trim().split(/\s+/).filter(Boolean).length;
      }
    } catch {
      // No references directory
    }

    skills.push({
      name,
      skillLines,
      skillWords,
      skillBytes,
      estSkillTokens: Math.ceil(skillBytes / 4),
      estFrontmatterTokens: Math.ceil(frontmatterBytes / 4),
      refFiles,
      refWords,
      refBytes,
      estRefTokens: Math.ceil(refBytes / 4),
    });
  }

  const totalFrontmatterTokens = skills.reduce((a, s) => a + s.estFrontmatterTokens, 0);
  const totalSkillTokens = skills.reduce((a, s) => a + s.estSkillTokens, 0);
  const totalRefTokens = skills.reduce((a, s) => a + s.estRefTokens, 0);
  const totalAllTokens = totalSkillTokens + totalRefTokens;
  const avgSkillLines = round(skills.reduce((a, s) => a + s.skillLines, 0) / skills.length, 1);
  const avgSkillTokens = Math.round(totalSkillTokens / skills.length);

  return {
    tokenHeuristic: "bytes / 4 (approximate English Markdown estimate)",
    skillCount: skills.length,
    avgSkillLines,
    avgSkillTokens,
    alwaysLoadedFrontmatterTokens: totalFrontmatterTokens,
    totalSkillBodyTokens: totalSkillTokens,
    totalReferenceTokens: totalRefTokens,
    progressiveDisclosureOffloadPct: round((totalRefTokens / totalAllTokens) * 100, 1),
    singleSkillActivationSavingPct: round(
      (1 - (totalFrontmatterTokens + avgSkillTokens) / totalAllTokens) * 100,
      1
    ),
    skills,
  };
}

async function measureOperationalLatency(tempRoot, runs) {
  const results = {};

  // 1. validate-skills.mjs
  const validateSamples = [];
  for (let i = 0; i < runs; i += 1) {
    const res = await runNode([SCRIPTS.validateSkills]);
    if (res.code !== 0) throw new Error(`validate-skills failed: ${res.stderr}`);
    validateSamples.push(res.durationMs);
  }
  results.validateSkills = summarizeTimings(validateSamples);

  // 2. Docs scaffold, catalog validate, portal build, portal check, installer
  const minSamples = [];
  const fullSamples = [];
  const catalogSamples = [];
  const portalSamples = [];
  const checkPortalSamples = [];
  const installSamples = [];

  for (let i = 0; i < runs; i += 1) {
    const minDir = path.join(tempRoot, `lat-min-${i}`);
    const fullDir = path.join(tempRoot, `lat-full-${i}`);
    const portalDir = path.join(tempRoot, `lat-portal-${i}`);
    const installDir = path.join(tempRoot, `lat-install-${i}`, "skills");

    const rMin = await runNode([SCRIPTS.scaffoldDocs, "--target", minDir, "--profile", "minimal"]);
    if (rMin.code !== 0) throw new Error(`scaffold minimal failed: ${rMin.stderr}`);
    minSamples.push(rMin.durationMs);

    const rFull = await runNode([SCRIPTS.scaffoldDocs, "--target", fullDir, "--profile", "full"]);
    if (rFull.code !== 0) throw new Error(`scaffold full failed: ${rFull.stderr}`);
    fullSamples.push(rFull.durationMs);

    const rCat = await runNode([SCRIPTS.validateCatalogs, "--docs", fullDir, "--strict", "--json"]);
    if (rCat.code !== 0) throw new Error(`validate-catalogs failed: ${rCat.stdout}\n${rCat.stderr}`);
    catalogSamples.push(rCat.durationMs);

    const rPortal = await runNode([SCRIPTS.buildPortal, "--docs", fullDir, "--out", portalDir]);
    if (rPortal.code !== 0) throw new Error(`build-portal failed: ${rPortal.stderr}`);
    portalSamples.push(rPortal.durationMs);

    const rCheckPortal = await runNode([SCRIPTS.checkPortal, "--portal", portalDir, "--strict", "--json"]);
    if (rCheckPortal.code !== 0) throw new Error(`check-portal failed: ${rCheckPortal.stdout}\n${rCheckPortal.stderr}`);
    checkPortalSamples.push(rCheckPortal.durationMs);

    const rInst = await runNode([
      SCRIPTS.installSkills, "--target", "custom", "--dest", installDir, "--with-bootstrap",
    ]);
    if (rInst.code !== 0) throw new Error(`install-skills failed: ${rInst.stderr}`);
    installSamples.push(rInst.durationMs);
  }

  // 3. Git worktree lifecycle (create + status + clean) in a dedicated temp Git repo
  const gitRepoDir = path.join(tempRoot, "lat-git-repo");
  await mkdir(gitRepoDir, { recursive: true });
  await execFileAsync("git", ["init"], { cwd: gitRepoDir });
  await execFileAsync("git", ["config", "user.email", "bench@example.invalid"], { cwd: gitRepoDir });
  await execFileAsync("git", ["config", "user.name", "Bench Runner"], { cwd: gitRepoDir });
  await writeFile(path.join(gitRepoDir, ".gitignore"), ".worktrees/\n", "utf8");
  await writeFile(path.join(gitRepoDir, "README.md"), "# Bench Repo\n", "utf8");
  await execFileAsync("git", ["add", "."], { cwd: gitRepoDir });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: gitRepoDir });

  const worktreeSamples = [];
  for (let i = 0; i < runs; i += 1) {
    const t0 = performance.now();
    const rCreate = await runNode([
      SCRIPTS.worktreeHelper, "create", "--repo", gitRepoDir, "--name", `wt-${i}`, "--branch", `slice/wt-${i}`,
    ]);
    if (rCreate.code !== 0) throw new Error(`worktree create failed: ${rCreate.stderr}`);
    const rStatus = await runNode([SCRIPTS.worktreeHelper, "status", "--repo", gitRepoDir]);
    if (rStatus.code !== 0) throw new Error(`worktree status failed: ${rStatus.stderr}`);
    const rClean = await runNode([SCRIPTS.worktreeHelper, "clean", "--repo", gitRepoDir, "--name", `wt-${i}`]);
    if (rClean.code !== 0) throw new Error(`worktree clean failed: ${rClean.stderr}`);
    worktreeSamples.push(round(performance.now() - t0));
  }

  results.scaffoldMinimal = summarizeTimings(minSamples);
  results.scaffoldFull18Docs = summarizeTimings(fullSamples);
  results.validateCatalogsStrict = summarizeTimings(catalogSamples);
  results.buildOfflinePortal18Pages = summarizeTimings(portalSamples);
  results.checkPortalStrict18Pages = summarizeTimings(checkPortalSamples);
  results.installAllSkillsWithBootstrap = summarizeTimings(installSamples);
  results.worktreeCreateStatusClean = summarizeTimings(worktreeSamples);

  return results;
}

async function runFaultInjection(tempRoot) {
  const catalogCases = [
    {
      id: "clean-full",
      target: "catalog",
      profile: "full",
      expectFail: false,
      expectedMatch: null,
      mutate: async () => {},
    },
    {
      id: "clean-minimal",
      target: "catalog",
      profile: "minimal",
      expectFail: false,
      expectedMatch: null,
      mutate: async () => {},
    },
    {
      id: "fault-p0-missing-acceptance",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "missing acceptance criteria",
      mutate: async (dir) => {
        const p = path.join(dir, "catalogs", "requirements.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.requirements[0].acceptance = "";
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    {
      id: "fault-p0-missing-testcases",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "no mapped testCases",
      mutate: async (dir) => {
        const p = path.join(dir, "catalogs", "requirements.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.requirements[0].testCases = [];
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    {
      id: "fault-tc-missing-in-test-plan",
      target: "catalog",
      profile: "full",
      expectFail: true,
      expectedMatch: "missing in 10_Test_Plan.md",
      mutate: async (dir) => {
        const p = path.join(dir, "10_Test_Plan.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace(/TC-002/g, "TC-REMOVED"), "utf8");
      },
    },
    {
      id: "fault-tc-missing-in-rtm",
      target: "catalog",
      profile: "full",
      expectFail: true,
      expectedMatch: "missing in 11_Traceability.md",
      mutate: async (dir) => {
        const p = path.join(dir, "11_Traceability.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace(/TC-002/g, "TC-REMOVED"), "utf8");
      },
    },
    {
      id: "fault-unverified-production-claim",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "without an evidence reference",
      mutate: async (dir) => {
        const p = path.join(dir, "catalogs", "requirements.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.requirements[0].status = "Production technical verified";
        data.requirements[0].evidence = "";
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    {
      id: "fault-api-unknown-requirement",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "FR-999",
      mutate: async (dir) => {
        const p = path.join(dir, "catalogs", "api-catalog.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.endpoints[0].linkedRequirements.push("FR-999");
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    {
      id: "fault-broken-relative-link",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "Broken relative link",
      mutate: async (dir) => {
        const p = path.join(dir, "01_Spec.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, `${text}\nSee [Missing](./does-not-exist.md).\n`, "utf8");
      },
    },
    {
      id: "fault-missing-diagram-embed",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "Unknown diagram embed",
      mutate: async (dir) => {
        const p = path.join(dir, "02_Architecture.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, `${text}\n{{diagram:DIAG-404}}\n`, "utf8");
      },
    },
    {
      id: "fault-svg-embedded-script",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "forbidden <script> element",
      mutate: async (dir) => {
        const p = path.join(dir, "diagrams", "context.svg");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace("</svg>", "<script>alert(1)</script></svg>"), "utf8");
      },
    },
    {
      id: "fault-invalid-data-classification",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "invalid classification",
      mutate: async (dir) => {
        const p = path.join(dir, "catalogs", "data-catalog.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.entities[0].fields[0].classification = "TopSecret";
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    // --- Bypass classes found in the v2.2 review (each passed the old checks) ---
    {
      id: "fault-tc-only-in-html-comment",
      target: "catalog",
      profile: "full",
      expectFail: true,
      expectedMatch: "missing in 10_Test_Plan.md",
      mutate: async (dir) => {
        const p = path.join(dir, "10_Test_Plan.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace(/^\| TC-002 \|.*$/m, "<!-- | TC-002 | removed | -->"), "utf8");
      },
    },
    {
      id: "fault-tc-only-in-prose",
      target: "catalog",
      profile: "full",
      expectFail: true,
      expectedMatch: "missing in 10_Test_Plan.md",
      mutate: async (dir) => {
        const p = path.join(dir, "10_Test_Plan.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace(/^\| TC-002 \|.*$/m, "TC-002 will be written later."), "utf8");
      },
    },
    {
      id: "fault-id-substring-false-match",
      target: "catalog",
      profile: "full",
      expectFail: true,
      expectedMatch: "does not appear in narrative source 03_SRS.md",
      mutate: async (dir) => {
        const p = path.join(dir, "03_SRS.md");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace(/\bFR-001\b/g, "FR-0010"), "utf8");
      },
    },
    {
      id: "fault-free-text-evidence",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "neither an http(s) URL nor an existing file",
      mutate: async (dir) => {
        const p = path.join(dir, "catalogs", "requirements.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.requirements[0].status = "Production technical verified";
        data.requirements[0].evidence = "trust me";
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    {
      id: "fault-svg-event-handler-remote-image",
      target: "catalog",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "inline event handler",
      mutate: async (dir) => {
        const p = path.join(dir, "diagrams", "context.svg");
        const text = await readFile(p, "utf8");
        await writeFile(
          p,
          text
            .replace("<svg ", "<svg onload=\"fetch('https://evil.example.invalid')\" ")
            .replace("</svg>", '<image href="https://evil.example.invalid/p.png"/></svg>'),
          "utf8"
        );
      },
    },
    // --- Clean controls that must NOT be flagged (guards against over-strict rules) ---
    {
      id: "clean-resolvable-evidence",
      target: "catalog",
      profile: "minimal",
      expectFail: false,
      expectedMatch: null,
      mutate: async (dir) => {
        await mkdir(path.join(dir, "evidence"), { recursive: true });
        await writeFile(path.join(dir, "evidence", "local-run.json"), "{}\n", "utf8");
        const p = path.join(dir, "catalogs", "requirements.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        data.requirements[0].status = "Local verified";
        data.requirements[0].evidence = "evidence/local-run.json; https://ci.example.invalid/runs/42";
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      },
    },
    {
      id: "clean-svg-with-external-hyperlink",
      target: "catalog",
      profile: "minimal",
      expectFail: false,
      expectedMatch: null,
      mutate: async (dir) => {
        const p = path.join(dir, "diagrams", "context.svg");
        const text = await readFile(p, "utf8");
        await writeFile(p, text.replace("</svg>", '<a href="https://example.org/spec"><text x="4" y="12">spec</text></a></svg>'), "utf8");
      },
    },
  ];

  const portalCases = [
    {
      id: "clean-portal-full",
      target: "portal",
      profile: "full",
      expectFail: false,
      expectedMatch: null,
      mutate: async () => {},
    },
    {
      id: "fault-portal-external-cdn",
      target: "portal",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "Offline violation",
      mutate: async (portalDir) => {
        const p = path.join(portalDir, "index.html");
        const html = await readFile(p, "utf8");
        await writeFile(
          p,
          html.replace("</head>", '<script src="https://cdn.example.invalid/lib.js"></script></head>'),
          "utf8"
        );
      },
    },
    {
      id: "fault-portal-broken-link",
      target: "portal",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "Broken internal portal link",
      mutate: async (portalDir) => {
        const p = path.join(portalDir, "index.html");
        const html = await readFile(p, "utf8");
        await writeFile(
          p,
          html.replace("</article>", '<p><a href="missing-page.html">Dead</a></p></article>'),
          "utf8"
        );
      },
    },
    {
      id: "fault-portal-protocol-relative-and-css-import",
      target: "portal",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "Offline violation",
      mutate: async (portalDir) => {
        const p = path.join(portalDir, "index.html");
        const html = await readFile(p, "utf8");
        await writeFile(
          p,
          html.replace(
            "</head>",
            '<link rel="stylesheet" href="//cdn.example.invalid/x.css"><style>@import url("https://fonts.example.invalid/f.css");</style></head>'
          ),
          "utf8"
        );
      },
    },
    {
      id: "fault-portal-javascript-url",
      target: "portal",
      profile: "minimal",
      expectFail: true,
      expectedMatch: "Unsafe markup",
      mutate: async (portalDir) => {
        const p = path.join(portalDir, "index.html");
        const html = await readFile(p, "utf8");
        await writeFile(p, html.replace("</article>", '<p><a href="javascript:alert(1)">x</a></p></article>'), "utf8");
      },
    },
    {
      id: "clean-portal-external-hyperlink",
      target: "portal",
      profile: "minimal",
      expectFail: false,
      expectedMatch: null,
      mutate: async (portalDir) => {
        const p = path.join(portalDir, "index.html");
        const html = await readFile(p, "utf8");
        await writeFile(p, html.replace("</article>", '<p><a href="https://example.org/spec">Spec</a></p></article>'), "utf8");
      },
    },
  ];

  const allCases = [...catalogCases, ...portalCases];
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  const details = [];

  for (const tc of allCases) {
    const docsDir = path.join(tempRoot, `fi-${tc.id}-docs`);
    const sc = await runNode([SCRIPTS.scaffoldDocs, "--target", docsDir, "--profile", tc.profile]);
    if (sc.code !== 0) throw new Error(`Scaffold failed for ${tc.id}: ${sc.stderr}`);

    let check;
    if (tc.target === "catalog") {
      await tc.mutate(docsDir);
      check = await runNode([SCRIPTS.validateCatalogs, "--docs", docsDir, "--strict", "--json"]);
    } else {
      const portalDir = path.join(tempRoot, `fi-${tc.id}-portal`);
      const bp = await runNode([SCRIPTS.buildPortal, "--docs", docsDir, "--out", portalDir]);
      if (bp.code !== 0) throw new Error(`build-portal failed for ${tc.id}: ${bp.stderr}`);
      await tc.mutate(portalDir);
      check = await runNode([SCRIPTS.checkPortal, "--portal", portalDir, "--strict", "--json"]);
    }

    const failed = check.code !== 0;
    const output = `${check.stdout}\n${check.stderr}`;
    const matchedReason = tc.expectedMatch ? output.includes(tc.expectedMatch) : true;

    let outcome = "";
    if (tc.expectFail && failed && matchedReason) {
      tp += 1;
      outcome = "TP";
    } else if (!tc.expectFail && !failed) {
      tn += 1;
      outcome = "TN";
    } else if (!tc.expectFail && failed) {
      fp += 1;
      outcome = "FP";
    } else {
      fn += 1;
      outcome = "FN";
    }

    details.push({
      id: tc.id,
      target: tc.target,
      expectFail: tc.expectFail,
      actualFail: failed,
      matchedExpectedReason: matchedReason,
      outcome,
    });
  }

  const precision = tp + fp === 0 ? 0 : round(tp / (tp + fp), 4);
  const recall = tp + fn === 0 ? 0 : round(tp / (tp + fn), 4);
  const f1 = precision + recall === 0 ? 0 : round((2 * precision * recall) / (precision + recall), 4);

  return {
    totalCases: allCases.length,
    confusionMatrix: { tp, tn, fp, fn },
    precision,
    recall,
    f1,
    details,
  };
}

async function verifyFixture(testFile) {
  const res = await runNode(["--test", testFile]);
  return {
    passed: res.code === 0,
    durationMs: res.durationMs,
    fixturePath: path.relative(REPO_ROOT, testFile).split(path.sep).join("/"),
  };
}

async function verifyScenarioFixtures() {
  return {
    S3: await verifyFixture(SCRIPTS.s3FixtureTest),
    S7: await verifyFixture(SCRIPTS.s7FixtureTest),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const rubric = JSON.parse(await readFile(RUBRIC_PATH, "utf8"));
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "se-skills-bench-"));

  try {
    const rubricResults = computeRubricStandings(rubric);
    const contextFootprint = await measureContextFootprint();
    const latency = await measureOperationalLatency(tempRoot, args.runs);
    const faultInjection = await runFaultInjection(tempRoot);
    const fixtures = await verifyScenarioFixtures();
    const fixturesPassed = Object.values(fixtures).every((fixture) => fixture.passed);

    const report = {
      generatedAt: new Date().toISOString(),
      benchmarkVersion: rubric.benchmarkVersion,
      environment: {
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
        externalDependencies: 0,
      },
      dimensionCount: rubricResults.dimensionCount,
      rubricStandings: rubricResults.standings,
      dimensionDeltasVsBestPeer: rubricResults.deltas,
      contextFootprint,
      operationalLatencyMs: latency,
      driftAndPortalFaultInjection: faultInjection,
      empiricalFixtureSanity: fixtures,
    };

    if (args.write) {
      await mkdir(path.dirname(RESULTS_PATH), { recursive: true });
      await writeFile(RESULTS_PATH, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    }

    if (args.json) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    console.log(`Software Engineering Skills v${rubric.benchmarkVersion} — Benchmark Summary`);
    console.log(
      `Environment: ${report.environment.platform} (${report.environment.arch}), ` +
        `Node ${report.environment.nodeVersion}, 0 external deps\n`
    );

    console.log("1. Context Efficiency (Progressive Disclosure):");
    console.log(
      `   - ${contextFootprint.skillCount} skills | avg ${contextFootprint.avgSkillLines} lines (~${contextFootprint.avgSkillTokens} tokens) per SKILL.md`
    );
    console.log(
      `   - Always-loaded metadata: ~${contextFootprint.alwaysLoadedFrontmatterTokens} tokens | Offloaded to references/: ${contextFootprint.progressiveDisclosureOffloadPct}%`
    );
    console.log(
      `   - Single-skill activation savings vs monolithic load: ${contextFootprint.singleSkillActivationSavingPct}%`
    );

    console.log(`\n2. Operational Tooling Latency (median over ${args.runs} runs):`);
    for (const [op, stats] of Object.entries(latency)) {
      console.log(`   - ${op.padEnd(32)} median ${stats.medianMs} ms (min ${stats.minMs} / max ${stats.maxMs})`);
    }

    console.log(
      `\n3. Catalog & Portal Fault Injection (${faultInjection.totalCases} cases: ${faultInjection.confusionMatrix.tn + faultInjection.confusionMatrix.fp} clean + ${faultInjection.confusionMatrix.tp + faultInjection.confusionMatrix.fn} injected faults):`
    );
    console.log(
      `   - TP=${faultInjection.confusionMatrix.tp} TN=${faultInjection.confusionMatrix.tn} FP=${faultInjection.confusionMatrix.fp} FN=${faultInjection.confusionMatrix.fn} | Precision=${faultInjection.precision} Recall=${faultInjection.recall} F1=${faultInjection.f1}`
    );

    console.log("\n4. Empirical Eval Scenario Fixture Baselines:");
    for (const [scenario, fixture] of Object.entries(fixtures)) {
      console.log(`   - ${scenario} ${path.basename(fixture.fixturePath)}: ${fixture.passed ? "PASS" : "FAIL"} (${fixture.durationMs} ms)`);
    }

    console.log(
      `\nAppendix: Author's Self-Assessed Rubric (${rubricResults.dimensionCount} dimensions, weighted /100; not a measurement):`
    );
    for (const row of report.rubricStandings) {
      console.log(
        `   - ${row.name.padEnd(38)} ${String(row.weightedScore100).padStart(5)} / 100  (avg ${row.averageOutOf5}/5)`
      );
    }

    if (args.write) {
      console.log(`\nSaved JSON report to: ${path.relative(REPO_ROOT, RESULTS_PATH)}`);
    }

    if (faultInjection.f1 < 1 || !fixturesPassed) {
      process.exit(1);
    }
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
