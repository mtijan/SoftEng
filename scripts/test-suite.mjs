#!/usr/bin/env node
import { mkdtemp, rm, readFile, writeFile, access, mkdir, cp } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyTransaction } from "./lib/install-transaction.mjs";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const SCRIPTS = {
  validateSkills: path.join(REPO_ROOT, "scripts", "validate-skills.mjs"),
  installSkills: path.join(REPO_ROOT, "scripts", "install-skills.mjs"),
  scaffoldDocs: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "scaffold-docs.mjs"),
  validateCatalogs: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "validate-catalogs.mjs"),
  buildPortal: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "build-portal.mjs"),
  checkPortal: path.join(REPO_ROOT, "skills", "docs-portal-and-drift", "scripts", "check-portal.mjs"),
  worktreeHelper: path.join(REPO_ROOT, "skills", "git-worktree-and-slices", "scripts", "worktree-helper.mjs"),
  lintSkills: path.join(REPO_ROOT, "skills", "write-and-eval-skill", "scripts", "lint-skills.mjs"),
  routingEval: path.join(REPO_ROOT, "benchmarks", "routing-eval", "run-routing-eval.mjs"),
  checkBundle: path.join(REPO_ROOT, "scripts", "check-bundle.mjs"),
  installAntigravityPlugin: path.join(REPO_ROOT, "scripts", "install-antigravity-plugin.mjs"),
};

async function runNode(scriptPath, args = []) {
  try {
    const res = await execFileAsync(process.execPath, [scriptPath, ...args]);
    return { code: 0, stdout: res.stdout, stderr: res.stderr };
  } catch (err) {
    return { code: err.code || 1, stdout: err.stdout || "", stderr: err.stderr || err.message };
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "se-skills-v2-test-"));
  const results = [];

  async function test(name, fn) {
    await fn();
    results.push(name);
    console.log(`  [PASS] ${name}`);
  }

  try {
    console.log("Running Software Engineering Skills v2.4 end-to-end suite...\n");

    await test("validate-skills.mjs passes on repository (17 skills)", async () => {
      const res = await runNode(SCRIPTS.validateSkills);
      assert(res.code === 0, `validate-skills failed:\n${res.stdout}\n${res.stderr}`);
      assert(res.stdout.includes("Checked 17 skills"), `Expected 17 skills, got:\n${res.stdout}`);
    });

    await test("scaffold-docs.mjs creates full profile and preserves edited files on re-run", async () => {
      const docsDir = path.join(tempRoot, "docs-full");
      const first = await runNode(SCRIPTS.scaffoldDocs, [
        "--target", docsDir,
        "--project", "Acme Platform",
        "--profile", "full",
      ]);
      assert(first.code === 0, first.stderr);
      assert(await exists(path.join(docsDir, "03_SRS.md")), "03_SRS.md should exist");
      assert(await exists(path.join(docsDir, "catalogs", "requirements.json")), "requirements.json should exist");

      const markerPath = path.join(docsDir, "01_BRD.md");
      await writeFile(markerPath, "# Custom User Edit\n", "utf8");

      const second = await runNode(SCRIPTS.scaffoldDocs, [
        "--target", docsDir,
        "--project", "Acme Platform",
        "--profile", "full",
      ]);
      assert(second.code === 0, second.stderr);
      const preserved = await readFile(markerPath, "utf8");
      assert(preserved === "# Custom User Edit\n", "Re-run without --force must preserve existing files");
    });

    await test("validate-catalogs.mjs --strict passes on full and minimal scaffolds", async () => {
      const fullDir = path.join(tempRoot, "docs-full-clean");
      const minDir = path.join(tempRoot, "docs-minimal");

      assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", fullDir, "--profile", "full"])).code === 0, "full scaffold");
      assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", minDir, "--profile", "minimal"])).code === 0, "minimal scaffold");

      const fullCheck = await runNode(SCRIPTS.validateCatalogs, ["--docs", fullDir, "--strict", "--json"]);
      assert(fullCheck.code === 0, `full strict check failed:\n${fullCheck.stdout}\n${fullCheck.stderr}`);
      const fullJson = JSON.parse(fullCheck.stdout);
      assert(fullJson.passed === true && fullJson.counts.documents === 18, "expected 18 docs in full profile");

      const minCheck = await runNode(SCRIPTS.validateCatalogs, ["--docs", minDir, "--strict", "--json"]);
      assert(minCheck.code === 0, `minimal strict check failed:\n${minCheck.stdout}\n${minCheck.stderr}`);
      const minJson = JSON.parse(minCheck.stdout);
      assert(minJson.passed === true && minJson.counts.documents === 5, "expected 5 docs in minimal profile");
    });

    await test("validate-catalogs.mjs detects intentional catalog drift and missing evidence", async () => {
      const driftDir = path.join(tempRoot, "docs-drift");
      assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", driftDir, "--profile", "minimal"])).code === 0, "scaffold drift");

      const reqPath = path.join(driftDir, "catalogs", "requirements.json");
      const reqData = JSON.parse(await readFile(reqPath, "utf8"));
      reqData.requirements[0].status = "Local verified";
      reqData.requirements[0].evidence = "";
      await writeFile(reqPath, JSON.stringify(reqData, null, 2), "utf8");

      const apiPath = path.join(driftDir, "catalogs", "api-catalog.json");
      const apiData = JSON.parse(await readFile(apiPath, "utf8"));
      apiData.endpoints[0].linkedRequirements.push("FR-999");
      await writeFile(apiPath, JSON.stringify(apiData, null, 2), "utf8");

      const check = await runNode(SCRIPTS.validateCatalogs, ["--docs", driftDir, "--json"]);
      assert(check.code !== 0, "Drift check must fail when evidence is missing and FR-999 does not exist");
      const parsed = JSON.parse(check.stdout);
      assert(parsed.errors.some((e) => e.includes("without an evidence reference")), "Should flag missing evidence");
      assert(parsed.errors.some((e) => e.includes("FR-999")), "Should flag unknown FR-999");
    });

    await test("validate-catalogs.mjs rejects substring, comment-only, prose-only, and fake-evidence bypasses", async () => {
      async function scaffoldCase(name) {
        const dir = path.join(tempRoot, `bypass-${name}`);
        assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", dir, "--profile", "full"])).code === 0, `scaffold ${name}`);
        return dir;
      }
      async function editFile(file, fn) {
        await writeFile(file, fn(await readFile(file, "utf8")), "utf8");
      }
      async function editReq(dir, fn) {
        const p = path.join(dir, "catalogs", "requirements.json");
        const data = JSON.parse(await readFile(p, "utf8"));
        fn(data.requirements[0]);
        await writeFile(p, JSON.stringify(data, null, 2), "utf8");
      }
      async function check(dir) {
        const res = await runNode(SCRIPTS.validateCatalogs, ["--docs", dir, "--strict", "--json"]);
        return { code: res.code, report: JSON.parse(res.stdout) };
      }
      const all = (r) => [...r.errors, ...r.warnings].join("\n");

      // TC row removed but left behind in an HTML comment
      const comment = await scaffoldCase("tc-comment");
      await editFile(path.join(comment, "10_Test_Plan.md"), (t) => t.replace(/^\| TC-001 \|.*$/m, "<!-- | TC-001 | removed | -->"));
      let r = await check(comment);
      assert(r.code !== 0 && all(r.report).includes('"TC-001" mapped from "FR-001" is missing in 10_Test_Plan.md'), `comment-only TC must fail:\n${all(r.report)}`);

      // TC mentioned only in prose
      const prose = await scaffoldCase("tc-prose");
      await editFile(path.join(prose, "11_Traceability.md"), (t) => t.replace(/TC-001, /g, "") + "\nTC-001 will be added later.\n");
      r = await check(prose);
      assert(r.code !== 0 && all(r.report).includes("missing in 11_Traceability.md"), `prose-only TC must fail:\n${all(r.report)}`);

      // FR-001 only present as FR-0010 (substring false match)
      const substring = await scaffoldCase("substring");
      await editFile(path.join(substring, "03_SRS.md"), (t) => t.replace(/\bFR-001\b/g, "FR-0010"));
      r = await check(substring);
      assert(r.code !== 0 && all(r.report).includes('"FR-001" does not appear in narrative source 03_SRS.md'), `substring match must fail:\n${all(r.report)}`);

      // Verified status backed by free text instead of an artifact
      const fake = await scaffoldCase("fake-evidence");
      await editReq(fake, (req) => {
        req.status = "Production technical verified";
        req.evidence = "trust me, tests passed";
      });
      r = await check(fake);
      assert(r.code !== 0 && all(r.report).includes("is neither an http(s) URL nor an existing file"), `fake evidence must fail:\n${all(r.report)}`);

      // Real evidence file + URL passes
      const real = await scaffoldCase("real-evidence");
      const { mkdir } = await import("node:fs/promises");
      await mkdir(path.join(real, "evidence"), { recursive: true });
      await writeFile(path.join(real, "evidence", "local-run.json"), "{}\n", "utf8");
      await editReq(real, (req) => {
        req.status = "Local verified";
        req.evidence = "evidence/local-run.json#L1; https://ci.example.invalid/runs/42";
      });
      r = await check(real);
      assert(r.code === 0, `resolvable evidence must pass:\n${all(r.report)}`);

      // Legacy status spelling is mapped but fails --strict with a clear hint
      const alias = await scaffoldCase("status-alias");
      await mkdir(path.join(alias, "evidence"), { recursive: true });
      await writeFile(path.join(alias, "evidence", "staging.log"), "ok\n", "utf8");
      await editReq(alias, (req) => {
        req.status = "Integration/Staging verified";
        req.evidence = "evidence/staging.log";
      });
      r = await check(alias);
      assert(r.code !== 0 && r.report.errors.length === 0 && all(r.report).includes('use "Integration verified"'), `status alias must warn:\n${all(r.report)}`);

      // SVG with event handler and remote image
      const svg = await scaffoldCase("svg-handler");
      await editFile(path.join(svg, "diagrams", "context.svg"), (t) =>
        t.replace("<svg ", "<svg onload=\"fetch('https://evil.example.invalid')\" ").replace("</svg>", '<image href="https://evil.example.invalid/p.png"/></svg>')
      );
      r = await check(svg);
      assert(r.code !== 0 && all(r.report).includes("inline event handler onload="), `SVG onload must fail:\n${all(r.report)}`);
      assert(all(r.report).includes("loads an external resource"), `SVG remote image must fail:\n${all(r.report)}`);
    });

    await test("check-portal.mjs rejects protocol-relative, CSS, srcset, javascript: and handler bypasses", async () => {
      const docsDir = path.join(tempRoot, "portal-bypass-docs");
      assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", docsDir, "--profile", "minimal"])).code === 0, "scaffold");
      const cases = [
        ["protocol-relative link", '<link rel="stylesheet" href="//cdn.example.invalid/x.css">', "Offline violation"],
        ["style @import", '<style>@import url("https://fonts.example.invalid/f.css");</style>', "Offline violation"],
        ["srcset", '<img alt="" src="a.png" srcset="a.png 1x, https://img.example.invalid/b.png 2x">', "Offline violation"],
        ["javascript: href", '<a href="javascript:alert(1)">x</a>', "Unsafe markup"],
        ["event handler", '<p onclick="alert(1)">x</p>', "Unsafe markup"],
        ["iframe", '<iframe src="page.html"></iframe>', "Unsafe markup"],
      ];
      for (const [label, snippet, expected] of cases) {
        const portalDir = path.join(tempRoot, `portal-bypass-${label.replace(/\W+/g, "-")}`);
        assert((await runNode(SCRIPTS.buildPortal, ["--docs", docsDir, "--out", portalDir])).code === 0, `build ${label}`);
        const indexPath = path.join(portalDir, "index.html");
        const html = await readFile(indexPath, "utf8");
        await writeFile(indexPath, html.replace("</article>", `${snippet}</article>`), "utf8");
        const res = await runNode(SCRIPTS.checkPortal, ["--portal", portalDir, "--strict"]);
        assert(res.code !== 0 && res.stdout.includes(expected), `${label} must be rejected with "${expected}":\n${res.stdout}`);
      }

      // External navigation links are allowed: they are not loaded resources.
      const okDir = path.join(tempRoot, "portal-bypass-external-anchor");
      assert((await runNode(SCRIPTS.buildPortal, ["--docs", docsDir, "--out", okDir])).code === 0, "build ok");
      const okIndex = path.join(okDir, "index.html");
      const okHtml = await readFile(okIndex, "utf8");
      await writeFile(okIndex, okHtml.replace("</article>", '<p><a href="https://example.org/spec">Spec</a></p></article>'), "utf8");
      const ok = await runNode(SCRIPTS.checkPortal, ["--portal", okDir, "--strict"]);
      assert(ok.code === 0, `external <a href> must stay allowed:\n${ok.stdout}`);
    });

    await test("build-portal.mjs and check-portal.mjs build and verify offline zero-CDN HTML/SVG portal", async () => {
      const fullDir = path.join(tempRoot, "docs-full-clean");
      const portalDir = path.join(fullDir, "portal");
      const build = await runNode(SCRIPTS.buildPortal, ["--docs", fullDir, "--out", portalDir]);
      assert(build.code === 0, `build-portal failed:\n${build.stdout}\n${build.stderr}`);

      assert(await exists(path.join(portalDir, "index.html")), "index.html must exist");
      assert(await exists(path.join(portalDir, "assets", "portal.css")), "portal.css must exist");
      assert(await exists(path.join(portalDir, "assets", "portal.js")), "portal.js must exist");

      const archHtml = await readFile(path.join(portalDir, "06-architecture.html"), "utf8");
      assert(archHtml.includes("<svg "), "Architecture page should inline SVG diagram");
      assert(!/<(script|link)[^>]+https?:\/\//i.test(archHtml), "Generated HTML must contain zero external CDN assets");

      const portalCheck = await runNode(SCRIPTS.checkPortal, ["--portal", portalDir, "--strict", "--json"]);
      assert(portalCheck.code === 0, `check-portal failed:\n${portalCheck.stdout}\n${portalCheck.stderr}`);
      const parsed = JSON.parse(portalCheck.stdout);
      assert(parsed.passed === true && parsed.counts.pages === 18, "expected 18 verified HTML pages");
    });

    await test("install-skills.mjs lists, installs with bootstrap, filters, and uninstalls cleanly", async () => {
      const list = await runNode(SCRIPTS.installSkills, ["--list"]);
      assert(list.code === 0 && list.stdout.includes("Available skills (17)"), `Unexpected list output:\n${list.stdout}`);

      const destDir = path.join(tempRoot, "agent-root", "skills");
      const installAll = await runNode(SCRIPTS.installSkills, [
        "--target", "custom",
        "--dest", destDir,
        "--with-bootstrap",
      ]);
      assert(installAll.code === 0, installAll.stderr);
      assert(await exists(path.join(destDir, "grill-requirements", "SKILL.md")), "grill-requirements should be installed");
      assert(await exists(path.join(destDir, "git-worktree-and-slices", "scripts", "worktree-helper.mjs")), "worktree-helper should be copied");
      assert(await exists(path.join(destDir, "docs-portal-and-drift", "scripts", "build-portal.mjs")), "portal script should be copied");
      assert(await exists(path.join(tempRoot, "agent-root", "SKILL_ROUTER.md")), "SKILL_ROUTER.md should be created with --with-bootstrap");

      const uninstallOne = await runNode(SCRIPTS.installSkills, [
        "--target", "custom",
        "--dest", destDir,
        "--skill", "grill-requirements",
        "--uninstall",
      ]);
      assert(uninstallOne.code === 0, uninstallOne.stderr);
      assert(!(await exists(path.join(destDir, "grill-requirements"))), "grill-requirements should be removed");
      assert(await exists(path.join(destDir, "tdd-implement", "SKILL.md")), "other skills should remain intact");
      assert(await exists(path.join(destDir, "tdd-implement", ".installed-by-se-skills.json")), "installed skills carry the marker");
      assert(uninstallOne.stdout.includes("[backup] grill-requirements"), "uninstall must back up before removing");
    });

    await test("install-skills.mjs protects user-owned skills and backs up what it replaces", async () => {
      const destDir = path.join(tempRoot, "agent-root-safety", "skills");
      const { mkdir } = await import("node:fs/promises");
      const userSkill = path.join(destDir, "tdd-implement");
      await mkdir(userSkill, { recursive: true });
      await writeFile(path.join(userSkill, "SKILL.md"), "# My own tdd skill\n", "utf8");

      const refused = await runNode(SCRIPTS.installSkills, ["--target", "custom", "--dest", destDir]);
      assert(refused.code !== 0 && refused.stderr.includes("not installed by this tool"), `must refuse foreign folder:\n${refused.stderr}`);
      assert((await readFile(path.join(userSkill, "SKILL.md"), "utf8")) === "# My own tdd skill\n", "user skill must be untouched");
      assert(!(await exists(path.join(destDir, "grill-requirements"))), "preflight refusal must not install anything");

      const refusedUninstall = await runNode(SCRIPTS.installSkills, ["--target", "custom", "--dest", destDir, "--skill", "tdd-implement", "--uninstall"]);
      assert(refusedUninstall.code !== 0, "uninstall must refuse a folder it did not install");
      assert(await exists(path.join(userSkill, "SKILL.md")), "user skill must survive refused uninstall");

      const forced = await runNode(SCRIPTS.installSkills, ["--target", "custom", "--dest", destDir, "--force"]);
      assert(forced.code === 0, forced.stderr);
      const backupsRoot = path.join(tempRoot, "agent-root-safety", ".skill-backups");
      const { readdir } = await import("node:fs/promises");
      const stamps = await readdir(backupsRoot);
      assert(stamps.length === 1, "one timestamped backup folder expected");
      const backedUp = await readFile(path.join(backupsRoot, stamps[0], "tdd-implement", "SKILL.md"), "utf8");
      assert(backedUp === "# My own tdd skill\n", "forced replace must back up the user's original first");

      // Re-install over our own copy needs no --force.
      const again = await runNode(SCRIPTS.installSkills, ["--target", "custom", "--dest", destDir, "--skill", "tdd-implement"]);
      assert(again.code === 0 && again.stdout.includes("[replace] tdd-implement"), `reinstall over own copy:\n${again.stdout}${again.stderr}`);
    });

    await test("lint-skills.mjs passes installed skills standalone and flags non-portable skills", async () => {
      const installed = path.join(tempRoot, "agent-root", "skills");
      const lintInstalled = await runNode(SCRIPTS.lintSkills, ["--skills", installed, "--strict"]);
      assert(lintInstalled.code === 0, `installed skills must lint clean (self-contained):\n${lintInstalled.stdout}`);

      const { mkdir } = await import("node:fs/promises");
      const badRoot = path.join(tempRoot, "bad-skills");
      const bad = path.join(badRoot, "bad-skill");
      await mkdir(bad, { recursive: true });
      await writeFile(
        path.join(bad, "SKILL.md"),
        [
          "---",
          "name: bad-skill",
          "description: Does something useful for a while without saying when.",
          "---",
          "# Bad",
          "Run `node ./scripts/tool.mjs` then read [shared](../other/README.md).",
          "Also see <skill-dir>/references/missing.md.",
          "",
        ].join("\n"),
        "utf8"
      );
      const res = await runNode(SCRIPTS.lintSkills, ["--skills", badRoot]);
      assert(res.code !== 0, "bad skill must fail lint");
      for (const expected of [
        "CWD-relative command",
        "Link escapes the skill folder",
        "Reference to missing bundled file",
        'no "## Anti-Patterns"',
      ]) {
        assert(res.stdout.includes(expected), `lint output should mention "${expected}":\n${res.stdout}`);
      }
    });

    await test("worktree-helper.mjs creates, inspects, guards dirty tree, and cleans up a real Git worktree", async () => {
      const repoDir = path.join(tempRoot, "git-sandbox");
      const { mkdir } = await import("node:fs/promises");
      await mkdir(repoDir, { recursive: true });
      await execFileAsync("git", ["init"], { cwd: repoDir });
      await execFileAsync("git", ["config", "user.email", "bench@example.invalid"], { cwd: repoDir });
      await execFileAsync("git", ["config", "user.name", "Bench Runner"], { cwd: repoDir });
      await writeFile(path.join(repoDir, ".gitignore"), ".worktrees/\n", "utf8");
      await writeFile(path.join(repoDir, "README.md"), "# Sandbox\n", "utf8");
      await execFileAsync("git", ["add", "."], { cwd: repoDir });
      await execFileAsync("git", ["commit", "-m", "initial"], { cwd: repoDir });

      const created = await runNode(SCRIPTS.worktreeHelper, [
        "create", "--repo", repoDir, "--name", "slice-01", "--branch", "slice/01-test",
      ]);
      assert(created.code === 0, `worktree create failed: ${created.stderr}`);
      const wtPath = path.join(repoDir, ".worktrees", "slice-01");
      assert(await exists(path.join(wtPath, "README.md")), "worktree should contain README.md");

      const status = await runNode(SCRIPTS.worktreeHelper, ["status", "--repo", repoDir]);
      assert(status.code === 0 && status.stdout.includes("slice/01-test"), `unexpected status: ${status.stdout}`);

      // Dirty worktree must be refused without --force
      await writeFile(path.join(wtPath, "dirty.txt"), "uncommitted\n", "utf8");
      const refused = await runNode(SCRIPTS.worktreeHelper, ["clean", "--repo", repoDir, "--name", "slice-01"]);
      assert(refused.code !== 0 && refused.stderr.includes("dirty worktree"), "clean must refuse dirty worktree without --force");

      // Remove untracked file so tree is clean, then clean succeeds
      await rm(path.join(wtPath, "dirty.txt"));
      const cleaned = await runNode(SCRIPTS.worktreeHelper, ["clean", "--repo", repoDir, "--name", "slice-01"]);
      assert(cleaned.code === 0, `clean failed on clean worktree: ${cleaned.stderr}`);
      assert(!(await exists(wtPath)), "worktree directory should be removed");

      // --delete-branch removes a merged branch but keeps unmerged work unless --force
      const branchExists = async (b) => {
        try {
          await execFileAsync("git", ["show-ref", "--verify", "--quiet", `refs/heads/${b}`], { cwd: repoDir });
          return true;
        } catch {
          return false;
        }
      };
      assert((await runNode(SCRIPTS.worktreeHelper, ["create", "--repo", repoDir, "--name", "merged"])).code === 0, "create merged");
      const mergedClean = await runNode(SCRIPTS.worktreeHelper, ["clean", "--repo", repoDir, "--name", "merged", "--delete-branch"]);
      assert(mergedClean.code === 0 && !(await branchExists("slice/merged")), `merged branch should be deleted:\n${mergedClean.stderr}`);

      assert((await runNode(SCRIPTS.worktreeHelper, ["create", "--repo", repoDir, "--name", "unmerged"])).code === 0, "create unmerged");
      const unmergedPath = path.join(repoDir, ".worktrees", "unmerged");
      await writeFile(path.join(unmergedPath, "work.txt"), "slice work\n", "utf8");
      await execFileAsync("git", ["add", "."], { cwd: unmergedPath });
      await execFileAsync("git", ["commit", "-m", "slice work"], { cwd: unmergedPath });
      const keep = await runNode(SCRIPTS.worktreeHelper, ["clean", "--repo", repoDir, "--name", "unmerged", "--delete-branch"]);
      assert(keep.code !== 0 && keep.stderr.includes("was kept") && (await branchExists("slice/unmerged")), `unmerged branch must be kept:\n${keep.stderr}`);
      await execFileAsync("git", ["branch", "-D", "slice/unmerged"], { cwd: repoDir });
    });

    await test("partial installs and uninstalls keep both routers current and preserve the original rules bytes", async () => {
      const wsDir = path.join(tempRoot, "wire-ws");
      await mkdir(wsDir, { recursive: true });
      const rulesFile = path.join(wsDir, "CUSTOM.md");
      const routerFile = path.join(wsDir, ".agents", "SKILL_ROUTER.md");
      const before = "\uFEFF# My Project Rules\r\n\r\n\r\n- Keep everything simple.  ";
      const after = "\r\n## Rules added after wiring\r\n  Leading and trailing spaces.  ";
      await writeFile(rulesFile, before, "utf8");
      const args = ["--target", "workspace", "--workspace", wsDir];
      const names = (content) => [...content.matchAll(/^\| [^|]+ \| `([a-z-]+)` \|/gm)].map((match) => match[1]);

      const first = await runNode(SCRIPTS.installSkills, [
        ...args, "--skill", "tdd-implement", "--with-bootstrap", "--wire-rules", "CUSTOM.md",
      ]);
      assert(first.code === 0, `first wire failed: ${first.stderr}`);
      const afterFirst = await readFile(rulesFile, "utf8");
      assert(afterFirst.startsWith(before), "original user rules must be preserved");
      assert(names(afterFirst).join() === "tdd-implement", "only the installed skill should be wired");
      assert(!afterFirst.includes("`review-and-verify`"), "uninstalled companions must be omitted");
      assert(names(await readFile(routerFile, "utf8")).join() === "tdd-implement", "standalone router must use the same selection");
      await writeFile(rulesFile, afterFirst + after, "utf8");

      const second = await runNode(SCRIPTS.installSkills, [...args, "--skill", "review-and-verify"]);
      assert(second.code === 0, `second wire failed: ${second.stderr}`);
      const afterSecond = await readFile(rulesFile, "utf8");
      assert(afterSecond.split("<!-- BEGIN SE-SKILLS-ROUTER -->").length === 2, "router block must not be duplicated");
      assert(names(afterSecond).join() === "tdd-implement,review-and-verify", "wiring must follow incremental installs");
      assert(names(await readFile(routerFile, "utf8")).join() === "tdd-implement,review-and-verify", "standalone router must also update");

      const partial = await runNode(SCRIPTS.installSkills, [...args, "--skill", "tdd-implement", "--uninstall"]);
      assert(partial.code === 0, partial.stderr);
      assert(names(await readFile(rulesFile, "utf8")).join() === "review-and-verify", "partial uninstall must retain remaining wired skills");
      assert(names(await readFile(routerFile, "utf8")).join() === "review-and-verify", "standalone router must retain remaining skills");

      const unwired = await runNode(SCRIPTS.installSkills, [...args, "--skill", "review-and-verify", "--uninstall"]);
      assert(unwired.code === 0, `unwire failed: ${unwired.stderr}`);
      assert((await readFile(rulesFile, "utf8")) === before + after, "unwire must preserve user spacing, BOM, and line endings");
      assert(!(await exists(routerFile)), "standalone router must be removed with the last skill");
    });

    await test("installer adopts legacy routers and preserves original text around a legacy block", async () => {
      const wsDir = path.join(tempRoot, "legacy-wiring");
      const args = ["--target", "workspace", "--workspace", wsDir, "--skill", "tdd-implement"];
      const install = await runNode(SCRIPTS.installSkills, args);
      assert(install.code === 0, install.stderr);
      const rules = path.join(wsDir, "AGENTS.md");
      const router = path.join(wsDir, ".agents", "SKILL_ROUTER.md");
      const prefix = "# User rules\n\n\n";
      const suffix = "\n\n  Preserve this.  ";
      const legacy = "# Software Engineering Skills v2.4 — Lightweight Session Router\n\nLegacy router\n";
      await writeFile(rules, prefix + "<!-- BEGIN SE-SKILLS-ROUTER -->\n" + legacy + "<!-- END SE-SKILLS-ROUTER -->" + suffix);
      await writeFile(router, legacy);

      const uninstall = await runNode(SCRIPTS.installSkills, [...args, "--uninstall"]);
      assert(uninstall.code === 0, uninstall.stderr);
      assert((await readFile(rules, "utf8")) === prefix + suffix, "legacy unwire must remove only the fenced section");
      assert(!(await exists(router)), "legacy standalone router must be removed");
    });

    await test("installer rejects an invalid rules target before writing and rolls back failed replacements", async () => {
      const wsDir = path.join(tempRoot, "invalid-wiring");
      await mkdir(path.join(wsDir, "rules-directory"), { recursive: true });
      const invalid = await runNode(SCRIPTS.installSkills, [
        "--target", "workspace", "--workspace", wsDir, "--skill", "tdd-implement",
        "--with-bootstrap", "--wire-rules", "rules-directory",
      ]);
      assert(invalid.code !== 0 && invalid.stderr.includes("Expected a regular file"), "invalid rules path must fail preflight");
      assert(!(await exists(path.join(wsDir, ".agents"))), "preflight must leave the install target untouched");

      const first = path.join(wsDir, "first.txt");
      const second = path.join(wsDir, "second.txt");
      await writeFile(first, "first original");
      await writeFile(second, "second original");
      let failed = false;
      try {
        await applyTransaction([
          { file: first, present: true, stage: (next) => writeFile(next, "replacement") },
          { file: second, present: true, stage: async () => {} },
        ], null);
      } catch (error) {
        failed = error.code === "ENOENT";
      }
      assert(failed, "a missing staged replacement must fail publication");
      assert((await readFile(first, "utf8")) === "first original", "rollback must restore the earlier published file");
      assert((await readFile(second, "utf8")) === "second original", "rollback must restore the file whose publication failed");
    });

    await test("run-routing-eval.mjs --strict passes across all 17 skills and exports blind trial sheet", async () => {
      const res = await runNode(SCRIPTS.routingEval, ["--strict", "--json"]);
      assert(res.code === 0, `routing eval failed:\n${res.stdout}\n${res.stderr}`);
      const data = JSON.parse(res.stdout);
      assert(data.passed === true && data.skillCount === 17 && data.totalPrompts === 40, `unexpected routing summary: ${res.stdout}`);
      assert(data.standardPathPrompts === 4 && data.escalationPrompts === 2, "routing catalog must cover Standard Path and escalation cases");
      assert(data.lexicalBaseline.forbiddenPrimaryCases === 0, "no prompt may rank a forbidden skill first");
      assert(data.lexicalBaseline.fastPathHits === 3 && data.lexicalBaseline.fastPathFalsePositives === 0, "Fast Path must distinguish positive and negative cases");
      assert(data.declaredRoutes.followUpHits === data.declaredRoutes.followUpCases, "follow-up expectations must be checked against primary router rows");

      const blindOut = path.join(tempRoot, "blind-routing.md");
      const exp = await runNode(SCRIPTS.routingEval, ["--export-blind", blindOut]);
      assert(exp.code === 0 && (await exists(blindOut)), `export-blind failed: ${exp.stderr}`);
    });

    await test("strict routing fails on missing Fast Path, false activations, and missing follow-up routes", async () => {
      const root = path.join(tempRoot, "routing-regression");
      const evalDir = path.join(root, "benchmarks", "routing-eval");
      const libDir = path.join(root, "scripts", "lib");
      await mkdir(evalDir, { recursive: true });
      await mkdir(libDir, { recursive: true });
      await cp(path.join(REPO_ROOT, "skills"), path.join(root, "skills"), { recursive: true });
      await cp(path.join(REPO_ROOT, "scripts", "lib", "skill-router.mjs"), path.join(libDir, "skill-router.mjs"));
      const evaluator = path.join(evalDir, "run-routing-eval.mjs");
      await cp(SCRIPTS.routingEval, evaluator);
      const prompts = JSON.parse(await readFile(path.join(path.dirname(SCRIPTS.routingEval), "prompts.json"), "utf8"));
      const promptsPath = path.join(evalDir, "prompts.json");
      prompts.cases.find((c) => c.id === "R28").prompt = "Correct the capitalization in the footer text.";
      const complex = prompts.cases.find((c) => c.id === "R01");
      complex.prompt += " A typo in the plan can wait.";
      await writeFile(promptsPath, JSON.stringify(prompts));
      const paraphrase = await runNode(evaluator, ["--strict", "--json"]);
      assert(paraphrase.code === 0, `simple capitalization edit should take the Fast Path: ${paraphrase.stdout}`);

      prompts.cases.find((c) => c.id === "R28").prompt = "Adjust the footer letter case.";
      complex.prompt = "Fix the typo in the footer.";
      await writeFile(promptsPath, JSON.stringify(prompts));
      const router = path.join(root, "skills", "write-and-eval-skill", "assets", "bootstrap", "AGENTS_BOOTSTRAP.md");
      await writeFile(router, (await readFile(router, "utf8")).replace("`security-hardening` or `spec-to-plan`", "`security-hardening`"));
      const regression = await runNode(evaluator, ["--strict", "--json"]);
      const result = JSON.parse(regression.stdout);
      assert(regression.code !== 0 && !result.passed, "routing regressions must fail the CI command");
      assert(result.errors.some((error) => error.includes("R28 missed the Fast Path")), "missing Fast Path must be reported");
      assert(result.errors.some((error) => error.includes("R01 incorrectly took the Fast Path")), "false Fast Path must be reported");
      assert(result.errors.some((error) => error.includes("R05 expects follow-up routes missing")), "missing follow-up must be reported");
    });

    await test("observed routing grades the ordered primary, applicable follow-up, and forbidden activations", async () => {
      const file = path.join(tempRoot, "routing-observations.json");
      const primary = { id: "R13", activatedSkills: ["diagnose-bug", "tdd-implement"], fastPath: false, followUpApplicable: true };
      const fastPath = { id: "R28", activatedSkills: [], fastPath: true };
      const args = ["--strict", "--json", "--grade-observed", file];
      await writeFile(file, JSON.stringify({ observations: [primary, fastPath] }));
      const success = await runNode(SCRIPTS.routingEval, args);
      const observed = JSON.parse(success.stdout).observed;
      assert(success.code === 0 && observed.graded === 2 && observed.primaryHits === 2 && observed.followUpHits === 1, "valid recorded activations must pass");

      primary.activatedSkills = ["grill-requirements", "diagnose-bug"];
      await writeFile(file, JSON.stringify({ observations: [primary, fastPath] }));
      const failure = await runNode(SCRIPTS.routingEval, args);
      const result = JSON.parse(failure.stdout).observed.results[0];
      assert(failure.code !== 0 && !result.primaryMatched && result.followUpMatched === false &&
        result.forbidden.includes("grill-requirements"), "incorrect observed routing must report each failed check");
    });

    await test("examples/url-shortener-feature passes tests, strict catalog check, and offline portal check", async () => {
      const exRoot = path.join(REPO_ROOT, "examples", "url-shortener-feature");
      const exDocs = path.join(exRoot, "docs");
      const exPortal = path.join(tempRoot, "example-portal");

      const testRun = await execFileAsync(process.execPath, ["--test", path.join(exRoot, "test", "shortener.test.mjs")]);
      assert(testRun.stdout.includes("# fail 0"), `example tests failed:\n${testRun.stdout}`);

      const catCheck = await runNode(SCRIPTS.validateCatalogs, ["--docs", exDocs, "--strict", "--json"]);
      assert(catCheck.code === 0, `example catalog check failed:\n${catCheck.stdout}\n${catCheck.stderr}`);

      const build = await runNode(SCRIPTS.buildPortal, ["--docs", exDocs, "--out", exPortal]);
      assert(build.code === 0, `example portal build failed:\n${build.stderr}`);

      const check = await runNode(SCRIPTS.checkPortal, ["--portal", exPortal, "--strict", "--json"]);
      assert(check.code === 0, `example portal check failed:\n${check.stdout}\n${check.stderr}`);
    });

    await test("anti-bloat & reuse-before-build guardrails exist across lifecycle skills and wired router", async () => {
      const checks = [
        [path.join(REPO_ROOT, "skills", "design-architecture", "SKILL.md"), /Reuse before building/i],
        [path.join(REPO_ROOT, "skills", "design-architecture", "references", "adr-and-contract-templates.md"), /Build vs reuse/i],
        [path.join(REPO_ROOT, "skills", "security-hardening", "SKILL.md"), /Hand-rolling custom cryptography/i],
        [path.join(REPO_ROOT, "skills", "tdd-implement", "SKILL.md"), /Reuse before writing custom utilities/i],
        [path.join(REPO_ROOT, "skills", "review-and-verify", "SKILL.md"), /vetted libraries instead of verbose hand-rolled/i],
        [path.join(REPO_ROOT, "skills", "review-and-verify", "references", "two-axis-review-and-evidence.md"), /avoids code and dependency bloat/i],
        [path.join(REPO_ROOT, "skills", "improve-architecture", "SKILL.md"), /Hand-rolled infrastructure & dependency bloat/i],
        [path.join(REPO_ROOT, "skills", "compound-learnings", "references", "learning-and-constitution-templates.md"), /Reuse existing helpers, standard library APIs/i],
        [path.join(REPO_ROOT, "skills", "write-and-eval-skill", "assets", "bootstrap", "AGENTS_BOOTSTRAP.md"), /Keep repositories lean/i],
      ];
      for (const [filePath, pattern] of checks) {
        const text = await readFile(filePath, "utf8");
        assert(pattern.test(text), `Missing anti-bloat guardrail matching ${pattern} in ${path.relative(REPO_ROOT, filePath)}`);
      }
      const installedRouter = await readFile(path.join(tempRoot, "agent-root", "SKILL_ROUTER.md"), "utf8");
      assert(/Keep repositories lean/i.test(installedRouter), "Installed SKILL_ROUTER.md must carry anti-bloat guardrail");
      assert(/modern-web-guidance/i.test(installedRouter), "Installed SKILL_ROUTER.md must carry conditional modern-web-guidance note");
      assert(/Think before coding/i.test(installedRouter) && /Surgical changes/i.test(installedRouter), "Installed SKILL_ROUTER.md must carry surgical & think-before-coding guardrails");
      const grillSkill = await readFile(path.join(REPO_ROOT, "skills", "grill-requirements", "SKILL.md"), "utf8");
      const grillChecklist = await readFile(path.join(REPO_ROOT, "skills", "grill-requirements", "references", "question-tree-checklist.md"), "utf8");
      for (const marker of ["01_BRD", "05_UX", "06_Architecture", "08_API_Integration", "09_Security_Quality", "13_Operations", "Cluster 1", "Cluster 4"]) {
        assert(grillChecklist.includes(marker), `question-tree-checklist.md missing technical-doc intake marker: ${marker}`);
      }
      assert(/Cluster 1/.test(grillSkill) && /Documentation Profile/.test(grillSkill), "grill-requirements/SKILL.md must reference staged clusters and Documentation Profile");
    });

    await test("Standard Path keeps its steps and every escalation trigger in full and partial router installs", async () => {
      const lane = [
        /## Step 1: Standard Path/,
        /## Step 2: Full Path/,
        /Write a Mini-Spec/,
        /Implement it test-first as one slice/,
        /report `Local verified` only with real command output/,
      ];
      const triggers = [
        /Tenant scope, authorization, row-level security/,
        /Personal data, secrets, payments, or money movement/,
        /schema change is not purely additive/,
        /public API is added, or an existing one changes incompatibly/,
        /new dependency, external service, or second module/,
        /~5 acceptance criteria or ~10 files/,
        /open product decision surfaces/,
      ];
      const assertLane = (text, label) => {
        for (const pattern of [...lane, ...triggers]) {
          assert(pattern.test(text), `${label} is missing Standard Path text matching ${pattern}`);
        }
      };
      const source = await readFile(path.join(REPO_ROOT, "skills", "write-and-eval-skill", "assets", "bootstrap", "AGENTS_BOOTSTRAP.md"), "utf8");
      assertLane(source, "AGENTS_BOOTSTRAP.md");
      assertLane(await readFile(path.join(tempRoot, "agent-root", "SKILL_ROUTER.md"), "utf8"), "full-install SKILL_ROUTER.md");

      // Lines naming an uninstalled skill are dropped, so the triggers must never depend on one.
      const destDir = path.join(tempRoot, "standard-path-partial", "skills");
      const partial = await runNode(SCRIPTS.installSkills, ["--target", "custom", "--dest", destDir, "--skill", "diagnose-bug", "--with-bootstrap"]);
      assert(partial.code === 0, partial.stderr);
      const partialRouter = await readFile(path.join(tempRoot, "standard-path-partial", "SKILL_ROUTER.md"), "utf8");
      assertLane(partialRouter, "partial-install SKILL_ROUTER.md");
      assert(!partialRouter.includes("`tdd-implement`") && !partialRouter.includes("`security-hardening`"), "uninstalled skills must not be named in the partial router");
      assert(/always start with `diagnose-bug`/.test(partialRouter), "installed diagnose-bug must keep the bug routing line");

      const tdd = await readFile(path.join(REPO_ROOT, "skills", "tdd-implement", "SKILL.md"), "utf8");
      const review = await readFile(path.join(REPO_ROOT, "skills", "review-and-verify", "SKILL.md"), "utf8");
      assert(/Mini-Spec's acceptance criteria are the contract/.test(tdd), "tdd-implement must accept the Mini-Spec as the contract");
      assert(/Standard Path change cross an escalation trigger/.test(review), "review-and-verify must flag missed escalations");
    });

    await test("requirements inventory: use cases, global IDs, per-feature FRs, and scoped NFRs are agreed and templated", async () => {
      const read = (...parts) => readFile(path.join(REPO_ROOT, "skills", ...parts), "utf8");
      const checks = [
        [await read("grill-requirements", "SKILL.md"), [
          /Phase 4: Agree the Requirements Inventory/,
          /1\. \*\*Global use cases:\*\*[\s\S]*2\. \*\*System-wide NFRs:\*\*[\s\S]*3\. \*\*Per use case:\*\*[\s\S]*4\. \*\*Global review:\*\*/,
          /With about five use cases or fewer, show them all in one table/,
          /never ask the user for a target number/,
          /mark the inventory `Draft` and revisit it after the first prototype/,
          /Requirements Inventory\*\* \(from Phase 4/,
        ]],
        [await read("grill-requirements", "references", "question-tree-checklist.md"), [/Use Case Catalog/, /Requirements Inventory Check/, /never restarted per feature/]],
        [await read("domain-and-spec", "SKILL.md"), [/`UC-001`, `FR-001`, `NFR-001`/, /every `FR` traces to a `UC` or `BR`/, /naming the one it overrides/]],
        [await read("domain-and-spec", "references", "spec-templates.md"), [/Use Case Catalog \(`UC`\), Global Map/, /Use Case Specification \(One per `UC`\)/, /### System-Wide/, /### Feature-Specific/]],
        [await read("spec-to-plan", "SKILL.md"), [/`UC\/BR -> FR\/NFR -> Acceptance/]],
      ];
      for (const [text, patterns] of checks) {
        for (const pattern of patterns) assert(pattern.test(text), `requirements inventory rule missing: ${pattern}`);
      }
      const grillTokens = Math.ceil(Buffer.byteLength(await read("grill-requirements", "SKILL.md"), "utf8") / 4);
      assert(grillTokens <= 2100, `grill-requirements/SKILL.md should stay <= 2100 est. tokens, got ${grillTokens}`);
    });

    await test("scaffold-docs.mjs and validate-catalogs.mjs enforce UC/BR linkage and scoped NFR rules", async () => {
      const fullDir = path.join(tempRoot, "inv-full");
      const minDir = path.join(tempRoot, "inv-min");
      assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", fullDir, "--profile", "full"])).code === 0, "full scaffold");
      assert((await runNode(SCRIPTS.scaffoldDocs, ["--target", minDir, "--profile", "minimal"])).code === 0, "minimal scaffold");

      const prd = await readFile(path.join(fullDir, "02_PRD.md"), "utf8");
      const srs = await readFile(path.join(fullDir, "03_SRS.md"), "utf8");
      const flows = await readFile(path.join(fullDir, "04_Flows.md"), "utf8");
      const rtm = await readFile(path.join(fullDir, "11_Traceability.md"), "utf8");
      assert(/## Use Case Catalog/.test(prd) && /\bUC-001\b/.test(prd), "02_PRD.md must include the global UC catalog");
      assert(/### UC-001:/.test(flows), "04_Flows.md must include per-UC specification");
      assert(/### Feature:/.test(srs) && /Use Case \/ Business Rule/.test(srs) && /\bUC-001\b/.test(srs), "03_SRS.md must group FRs by feature with UC/BR column");
      assert(/### System-Wide/.test(srs) && /### Feature-Specific/.test(srs), "03_SRS.md must split NFRs into System-Wide and Feature-Specific");
      assert(/Use Case \/ Business Rule \/ Priority/.test(rtm) && /\bUC-001\b/.test(rtm), "11_Traceability.md must start RTM traceability at UC/BR");

      const minSpec = await readFile(path.join(minDir, "01_Spec.md"), "utf8");
      const minRtm = await readFile(path.join(minDir, "03_Plan_RTM.md"), "utf8");
      assert(/## Use Case Catalog/.test(minSpec) && /### UC-001:/.test(minSpec) && /### Feature:/.test(minSpec) && /### System-Wide/.test(minSpec) && /### Feature-Specific/.test(minSpec), "minimal 01_Spec.md must mirror UC/FR/NFR inventory structure");
      assert(/\bUC-001\b/.test(minRtm), "minimal 03_Plan_RTM.md must cite UC-001");

      const reqPath = path.join(fullDir, "catalogs", "requirements.json");
      const baseCatalog = JSON.parse(await readFile(reqPath, "utf8"));
      assert(baseCatalog.requirements[0].useCase === "UC-001", "scaffolded FR-001 must set useCase UC-001");
      assert(baseCatalog.requirements[1].scope === "system", "scaffolded NFR-001 must set scope system");

      // Valid feature-specific NFR override passes --strict when documented
      const srsWithOverride = `${srs}\n| NFR-002 | Records | Overrides NFR-001 | Performance | Bulk import time (s) | <= 5s | 1,000 rows | Automated benchmark | Planned |\n`;
      const rtmWithOverride = `${rtm}| NFR-002 | Records (overrides NFR-001) / P1 | ADR-001 | API-001 | TBD | TBD | Planned |\n`;
      await writeFile(path.join(fullDir, "03_SRS.md"), srsWithOverride, "utf8");
      await writeFile(path.join(fullDir, "11_Traceability.md"), rtmWithOverride, "utf8");
      baseCatalog.requirements.push({
        id: "NFR-002",
        type: "NFR",
        scope: "feature",
        feature: "Records",
        overrides: "NFR-001",
        priority: "P1",
        title: "Bulk record import completes within 5s",
        source: "03_SRS.md",
        acceptance: "p95 bulk import <= 5s for 1,000 rows",
        testCases: [],
        status: "Planned",
        evidence: "",
      });
      await writeFile(reqPath, JSON.stringify(baseCatalog, null, 2), "utf8");
      const validOverride = await runNode(SCRIPTS.validateCatalogs, ["--docs", fullDir, "--strict", "--json"]);
      assert(validOverride.code === 0, `valid feature-specific NFR override must pass:\n${validOverride.stdout}`);

      // Invalid useCase format, missing useCase in narrative/RTM, and malformed NFR scope/overrides fail
      const badCases = [
        [(c) => { c.requirements[0].useCase = "STORY-1"; }, "invalid useCase"],
        [(c) => { c.requirements[0].useCase = "UC-099"; }, "UC-099"],
        [(c) => { c.requirements[0].scope = "system"; }, "only allowed on NFR"],
        [(c) => { delete c.requirements[2].feature; }, "missing \"feature\""],
        [(c) => { delete c.requirements[2].overrides; }, "must specify \"overrides\""],
        [(c) => { c.requirements[2].overrides = "NFR-999"; }, "unknown system-wide NFR \"NFR-999\""],
      ];
      for (const [mutate, expected] of badCases) {
        const clone = structuredClone(baseCatalog);
        mutate(clone);
        await writeFile(reqPath, JSON.stringify(clone, null, 2), "utf8");
        const check = await runNode(SCRIPTS.validateCatalogs, ["--docs", fullDir, "--strict", "--json"]);
        const report = JSON.parse(check.stdout);
        const combined = [...report.errors, ...report.warnings].join("\n");
        assert(check.code !== 0 && combined.includes(expected), `expected failure matching "${expected}", got:\n${combined}`);
      }
    });

    await test("se-skills-bundle README stays plain-language and Antigravity plugin builds cleanly", async () => {
      const bundleReadme = await readFile(path.join(REPO_ROOT, "se-skills-bundle", "README.md"), "utf8");
      assert(!/Socratic clarification & proportional Risk Sweep Gate/.test(bundleReadme), "bundle README should use plain-language summaries");
      assert(/Mini-Spec/.test(bundleReadme) && /use cases/.test(bundleReadme), "bundle README should reflect current plain-language skill scope");

      const pluginDest = path.join(tempRoot, "agy-plugin");
      const build = await runNode(SCRIPTS.installAntigravityPlugin, ["--dest", pluginDest]);
      assert(build.code === 0, `install-antigravity-plugin failed:\n${build.stdout}\n${build.stderr}`);
      const rules = await readFile(path.join(pluginDest, "rules", "AGENTS.md"), "utf8");
      const workflow = await readFile(path.join(pluginDest, "skills", "softwareskill-00-workflow", "SKILL.md"), "utf8");
      const grill = await readFile(path.join(pluginDest, "skills", "softwareskill-01-grill-requirements", "SKILL.md"), "utf8");
      assert(/## Step 1: Standard Path/.test(rules), "plugin rules/AGENTS.md must include Standard Path");
      assert(/## Step 1: Standard Path Check/.test(workflow) && /Fast,\s+Standard,\s+and\s+Full\s+Paths/i.test(workflow), "plugin 00-workflow must describe Fast, Standard, and Full Paths");
      assert(/Phase 4: Agree the Requirements Inventory/.test(grill) && /Clarify a request by interviewing/.test(grill), "plugin 01-grill-requirements must carry latest SKILL.md");

      const lint = await runNode(SCRIPTS.lintSkills, ["--skills", path.join(pluginDest, "skills"), "--strict"]);
      assert(lint.code === 0 && lint.stdout.includes("18 skill(s)"), `generated Antigravity plugin skills must pass strict lint:\n${lint.stdout}\n${lint.stderr}`);
    });

    await test("check-bundle.mjs passes on the repository and reports each kind of bundle drift", async () => {
      const clean = await runNode(SCRIPTS.checkBundle, ["--json"]);
      assert(clean.code === 0, `se-skills-bundle is out of sync; run npm run package:bundle:\n${clean.stdout}`);

      const root = path.join(tempRoot, "bundle-drift");
      const skillsCopy = path.join(root, "skills");
      const bundleCopy = path.join(root, "se-skills-bundle");
      await cp(path.join(REPO_ROOT, "skills"), skillsCopy, { recursive: true });
      await cp(path.join(REPO_ROOT, "se-skills-bundle"), bundleCopy, { recursive: true });
      const tddSkill = path.join(bundleCopy, "skills", "tdd-implement", "SKILL.md");
      await writeFile(tddSkill, `${await readFile(tddSkill, "utf8")}\nEdited by hand.\n`);
      await writeFile(path.join(bundleCopy, "skills", "diagnose-bug", "stray.md"), "stray\n");
      await rm(path.join(bundleCopy, "skills", "agent-handoff"), { recursive: true, force: true });
      const router = path.join(bundleCopy, "SKILL_ROUTER.md");
      await writeFile(router, (await readFile(router, "utf8")).replace("## Step 1: Standard Path", "## Step 1: Removed"));

      const drift = await runNode(SCRIPTS.checkBundle, ["--skills", skillsCopy, "--bundle", bundleCopy, "--json"]);
      const report = JSON.parse(drift.stdout);
      assert(drift.code !== 0 && !report.passed, "bundle drift must fail the check");
      for (const expected of [
        "Differs from skills/: tdd-implement/SKILL.md",
        "Extra in bundle: diagnose-bug/stray.md",
        "Missing from bundle: agent-handoff",
        "SKILL_ROUTER.md does not match",
      ]) {
        assert(report.errors.some((error) => error.startsWith(expected)), `check-bundle must report "${expected}": ${drift.stdout}`);
      }
    });

    console.log(`\nAll ${results.length} end-to-end tests passed.`);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`\n[FAIL] ${err.message}`);
  process.exit(1);
});
