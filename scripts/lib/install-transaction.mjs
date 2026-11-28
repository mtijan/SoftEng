import { cp, lstat, mkdir, mkdtemp, open, rename, rm, rmdir, stat, unlink } from "node:fs/promises";
import path from "node:path";

export async function entryAt(file) {
  try {
    return await lstat(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function makeDirectory(dir, created) {
  if (await entryAt(dir)) {
    if (!(await stat(dir)).isDirectory()) throw new Error("Expected a directory: " + dir);
    return;
  }
  await makeDirectory(path.dirname(dir), created);
  try {
    await mkdir(dir);
    created.push(dir);
  } catch (error) {
    if (error.code !== "EEXIST" || !(await stat(dir)).isDirectory()) throw error;
  }
}

async function pruneDirectories(created) {
  for (const dir of new Set(created.sort((a, b) => b.length - a.length))) {
    try {
      await rmdir(dir);
    } catch (error) {
      if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(error.code)) throw error;
    }
  }
}

export function installLockPath(destination) {
  return path.join(path.dirname(destination), `.${path.basename(destination)}.se-skills.lock`);
}

export async function withInstallLock(destination, action) {
  const lockPath = installLockPath(destination);
  const created = [];
  let lock;
  try {
    await makeDirectory(path.dirname(lockPath), created);
    try {
      lock = await open(lockPath, "wx");
    } catch (error) {
      if (error.code === "EEXIST") throw new Error(`Installer lock already exists: ${lockPath}`);
      throw error;
    }
    return await action();
  } finally {
    if (lock) {
      await lock.close();
      await unlink(lockPath);
    }
    await pruneDirectories(created);
  }
}

async function verifyOriginal(item) {
  if (item.expected === undefined) return;
  const current = await entryAt(item.file);
  if (!current && !item.expected) return;
  const fields = ["dev", "ino", "mode", "size", "mtimeMs", "ctimeMs"];
  if (!current || !item.expected || fields.some((field) => current[field] !== item.expected[field])) {
    throw new Error("Path changed during installation: " + item.file);
  }
}

export async function applyTransaction(changes, backupRoot) {
  const created = [];
  const staged = [];
  let retainStaging = false;
  try {
    // Put each replacement and its original on the same filesystem for rename.
    for (const change of changes) {
      const parent = path.dirname(change.file);
      await makeDirectory(parent, created);
      const scratch = await mkdtemp(path.join(parent, ".se-skills-"));
      const item = { ...change, scratch, next: path.join(scratch, "next"), previous: path.join(scratch, "previous") };
      staged.push(item);
      if (item.stage) await item.stage(item.next);
    }

    for (const item of staged) {
      if (backupRoot && item.present && item.backupLabel) {
        await makeDirectory(backupRoot, created);
        await cp(item.file, path.join(backupRoot, item.backupLabel), { recursive: true, force: false, errorOnExist: true });
      }
    }

    for (const item of staged) {
      await verifyOriginal(item);
      if (item.present) {
        await rename(item.file, item.previous);
        item.saved = true;
      }
      if (item.stage) {
        await rename(item.next, item.file);
        item.published = true;
      }
    }
  } catch (error) {
    const failures = [];
    for (const item of [...staged].reverse()) {
      try {
        if (item.published) await rename(item.file, item.next);
        if (item.saved) await rename(item.previous, item.file);
      } catch (rollbackError) {
        failures.push(`${item.scratch}: ${rollbackError.message}`);
      }
    }
    if (failures.length) {
      retainStaging = true;
      throw new Error(`${error.message}\nRollback incomplete. Recovery files: ${failures.join("; ")}`);
    }
    throw error;
  } finally {
    if (!retainStaging) {
      for (const item of staged) await rm(item.scratch, { recursive: true, force: true });
      await pruneDirectories(created);
    }
  }
}
