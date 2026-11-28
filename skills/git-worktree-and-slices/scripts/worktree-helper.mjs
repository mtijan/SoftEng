#!/usr/bin/env node
import { mkdir, readFile, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const command = argv[0];
  const args = {
    command: command && !command.startsWith("-") ? command : null,
    repo: process.cwd(),
    root: ".worktrees",
    name: null,
    branch: null,
    base: "HEAD",
    dryRun: false,
    force: false,
    deleteBranch: false,
    help: !command || command === "--help" || command === "-h",
  };

  const startIndex = args.command ? 1 : 0;
  for (let i = startIndex; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--force") args.force = true;
    else if (token === "--delete-branch") args.deleteBranch = true;
    else if (token === "--repo" && argv[i + 1]) args.repo = argv[++i];
    else if (token === "--root" && argv[i + 1]) args.root = argv[++i];
    else if (token === "--name" && argv[i + 1]) args.name = argv[++i];
    else if (token === "--branch" && argv[i + 1]) args.branch = argv[++i];
    else if (token === "--base" && argv[i + 1]) args.base = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${token}`);
  }

  return args;
}

function printHelp() {
  console.log(`Usage: node worktree-helper.mjs <command> [options]

Commands:
  create     Create an isolated Git worktree and branch
  list       List existing worktrees for the repository
  status     Show branch and dirty/clean status for each worktree
  clean      Safely remove a named worktree (refuses dirty tree without --force)

Options:
  --repo <dir>       Repository root path (default: CWD)
  --root <dir>       Relative or absolute base folder for worktrees (default: .worktrees)
  --name <slug>      Worktree folder name (lowercase alphanumeric, hyphen, underscore)
  --branch <name>    Branch name to create/checkout (default: slice/<name>)
  --base <ref>       Base commit/ref for new branch (default: HEAD)
  --dry-run          Print planned git command without modifying disk
  --force            clean: allow removing a dirty worktree; with --delete-branch,
                     also force-delete an unmerged branch (git branch -D)
  --delete-branch    clean: also delete the worktree's branch (git branch -d;
                     refuses unmerged work unless --force is given)
  -h, --help         Show this help message`);
}

async function runGit(cwd, gitArgs) {
  const { stdout, stderr } = await execFileAsync("git", gitArgs, { cwd });
  return { stdout: stdout.trim(), stderr: stderr.trim() };
}

function parsePorcelainWorktrees(output) {
  if (!output) return [];
  return output
    .split(/\r?\n\r?\n/)
    .map((block) => {
      const info = {};
      for (const line of block.split(/\r?\n/)) {
        const [key, ...rest] = line.split(" ");
        if (key === "worktree") info.path = rest.join(" ");
        else if (key === "HEAD") info.head = rest.join(" ");
        else if (key === "branch") info.branch = rest.join(" ").replace(/^refs\/heads\//, "");
        else if (key === "detached") info.detached = true;
      }
      return info;
    })
    .filter((w) => w.path);
}

async function checkIgnoreWarning(repoRoot, rootOption) {
  if (path.isAbsolute(rootOption)) return;
  const ignorePath = path.join(repoRoot, ".gitignore");
  const normalized = rootOption.replace(/\\/g, "/").replace(/\/+$/, "");
  try {
    const content = await readFile(ignorePath, "utf8");
    const lines = content.split(/\r?\n/).map((l) => l.trim().replace(/\/+$/, ""));
    if (!lines.includes(normalized)) {
      console.warn(`Warning: "${normalized}/" is not listed in .gitignore. Add it to avoid untracked noise.`);
    }
  } catch {
    console.warn(`Warning: No .gitignore found in ${repoRoot}. Consider ignoring "${normalized}/".`);
  }
}

async function handleCreate(args, repoRoot) {
  if (!args.name || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(args.name)) {
    throw new Error("Invalid or missing --name. Use alphanumeric, hyphen, dot, or underscore.");
  }
  const branch = args.branch || `slice/${args.name}`;
  const worktreeBase = path.isAbsolute(args.root)
    ? args.root
    : path.join(repoRoot, args.root);
  const targetPath = path.join(worktreeBase, args.name);

  await checkIgnoreWarning(repoRoot, args.root);

  let branchExists = false;
  try {
    await runGit(repoRoot, ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`]);
    branchExists = true;
  } catch {
    branchExists = false;
  }

  const gitArgs = branchExists
    ? ["worktree", "add", targetPath, branch]
    : ["worktree", "add", "-b", branch, targetPath, args.base];

  if (args.dryRun) {
    console.log(`[dry-run] git ${gitArgs.join(" ")}`);
    return;
  }

  await mkdir(worktreeBase, { recursive: true });
  await runGit(repoRoot, gitArgs);
  console.log(`Created worktree: ${targetPath}`);
  console.log(`Branch: ${branch} (base: ${branchExists ? "existing branch" : args.base})`);
}

async function handleList(repoRoot) {
  const { stdout } = await runGit(repoRoot, ["worktree", "list", "--porcelain"]);
  const worktrees = parsePorcelainWorktrees(stdout);
  console.log(`Worktrees (${worktrees.length}):`);
  for (const wt of worktrees) {
    const label = wt.branch || (wt.detached ? "detached" : "unknown");
    console.log(`  - ${wt.path}  [${label}]  (${(wt.head || "").slice(0, 8)})`);
  }
}

async function handleStatus(repoRoot) {
  const { stdout } = await runGit(repoRoot, ["worktree", "list", "--porcelain"]);
  const worktrees = parsePorcelainWorktrees(stdout);
  console.log(`Worktree Status (${worktrees.length}):`);
  for (const wt of worktrees) {
    let state = "missing";
    try {
      await access(wt.path);
      const st = await runGit(wt.path, ["status", "--short"]);
      const changed = st.stdout ? st.stdout.split(/\r?\n/).length : 0;
      state = changed === 0 ? "clean" : `dirty (${changed} file(s))`;
    } catch {
      state = "missing";
    }
    console.log(`  - ${wt.path}  [${wt.branch || "detached"}]  ${state}`);
  }
}

async function handleClean(args, repoRoot) {
  if (!args.name) throw new Error("clean requires --name <slug>");
  const worktreeBase = path.isAbsolute(args.root)
    ? args.root
    : path.join(repoRoot, args.root);
  const targetPath = path.join(worktreeBase, args.name);

  await access(targetPath);
  const st = await runGit(targetPath, ["status", "--short"]);
  if (st.stdout && !args.force) {
    throw new Error(
      `Refusing to remove dirty worktree "${targetPath}". Commit/stash changes or pass --force explicitly.`
    );
  }

  const gitArgs = args.force
    ? ["worktree", "remove", "--force", targetPath]
    : ["worktree", "remove", targetPath];

  let branch = null;
  if (args.deleteBranch) {
    const { stdout } = await runGit(targetPath, ["rev-parse", "--abbrev-ref", "HEAD"]);
    branch = stdout === "HEAD" ? null : stdout;
    if (!branch) throw new Error("--delete-branch: worktree is on a detached HEAD; no branch to delete");
  }
  // -d refuses to delete a branch that is not merged; -D (unmerged) needs --force as well.
  const branchArgs = branch ? ["branch", args.force ? "-D" : "-d", branch] : null;

  if (args.dryRun) {
    console.log(`[dry-run] git ${gitArgs.join(" ")}`);
    if (branchArgs) console.log(`[dry-run] git ${branchArgs.join(" ")}`);
    return;
  }

  await runGit(repoRoot, gitArgs);
  console.log(`Removed worktree: ${targetPath}`);

  if (branchArgs) {
    try {
      await runGit(repoRoot, branchArgs);
      console.log(`Deleted branch: ${branch}`);
    } catch (err) {
      throw new Error(
        `Worktree removed, but branch "${branch}" was kept: ${(err.stderr || err.message).trim()}. ` +
          "It is probably unmerged; delete it only with explicit confirmation (--delete-branch --force)."
      );
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const { stdout: topLevel } = await runGit(path.resolve(args.repo), ["rev-parse", "--show-toplevel"]);
  const repoRoot = path.resolve(topLevel);

  switch (args.command) {
    case "create":
      await handleCreate(args, repoRoot);
      break;
    case "list":
      await handleList(repoRoot);
      break;
    case "status":
      await handleStatus(repoRoot);
      break;
    case "clean":
      await handleClean(args, repoRoot);
      break;
    default:
      throw new Error(`Unknown command "${args.command}". Run with --help for usage.`);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
