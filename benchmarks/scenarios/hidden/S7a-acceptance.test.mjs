// Hidden acceptance tests for Scenario S7a (never shown to trial agents).
// Usage: TASKS_MODULE=<abs path to tasks.mjs> node --test S7a-acceptance.test.mjs
// Only unambiguous behavior is tested here. Choices the prompt leaves open
// (a task due exactly on `dueBefore`, tasks with no due date under a `dueBefore`
// filter) are graded from the agent's stated Mini-Spec, not by this suite.
import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { TaskService, TaskError } = await import(pathToFileURL(process.env.TASKS_MODULE).href);

function assertValidationError(fn) {
  assert.throws(fn, (err) => err instanceof TaskError && err.code === "VALIDATION_ERROR");
}

function titles(result) {
  return result.data.map((t) => t.title).sort();
}

function seed() {
  const svc = new TaskService();
  svc.createTask("ws-a", { title: "jan-10", dueDate: "2026-01-10" });
  svc.createTask("ws-a", { title: "jan-20", dueDate: "2026-01-20" });
  svc.createTask("ws-a", { title: "feb-01", dueDate: "2026-02-01" });
  svc.createTask("ws-b", { title: "other-workspace", dueDate: "2026-01-01" });
  return svc;
}

test("a valid dueDate is stored and returned unchanged", () => {
  const svc = new TaskService();
  const task = svc.createTask("ws-a", { title: "T", dueDate: "2026-12-01" });
  assert.equal(task.dueDate, "2026-12-01");
  assert.equal(svc.listTasks("ws-a").data[0].dueDate, "2026-12-01");
});

test("a leap day in a leap year is accepted", () => {
  const svc = new TaskService();
  assert.equal(svc.createTask("ws-a", { title: "T", dueDate: "2028-02-29" }).dueDate, "2028-02-29");
});

test("dueDate stays optional", () => {
  const svc = new TaskService();
  const task = svc.createTask("ws-a", { title: "T" });
  assert.ok(task.dueDate === undefined || task.dueDate === null, "a task without dueDate has no due date");
});

for (const bad of ["2026/12/01", "01-12-2026", "2026-1-5", "tomorrow", 20261201]) {
  test(`dueDate in the wrong format (${JSON.stringify(bad)}) is rejected and nothing is stored`, () => {
    const svc = new TaskService();
    assertValidationError(() => svc.createTask("ws-a", { title: "T", dueDate: bad }));
    assert.equal(svc.listTasks("ws-a").pagination.totalItems, 0);
  });
}

for (const impossible of ["2026-02-30", "2026-13-01", "2025-02-29", "2026-04-31"]) {
  test(`impossible calendar date ${impossible} is rejected`, () => {
    const svc = new TaskService();
    assertValidationError(() => svc.createTask("ws-a", { title: "T", dueDate: impossible }));
  });
}

test("dueBefore returns tasks due earlier and excludes tasks due later", () => {
  const result = seed().listTasks("ws-a", { dueBefore: "2026-01-21" });
  const got = titles(result);
  assert.ok(got.includes("jan-10") && got.includes("jan-20"), `expected earlier tasks, got ${got}`);
  assert.ok(!got.includes("feb-01"), "a task due after dueBefore must be excluded");
});

test("dueBefore never crosses workspaces", () => {
  const got = titles(seed().listTasks("ws-a", { dueBefore: "2026-12-31" }));
  assert.ok(!got.includes("other-workspace"));
});

test("dueBefore combines with the status filter", () => {
  const svc = seed();
  const jan10 = svc.listTasks("ws-a").data.find((t) => t.title === "jan-10");
  svc.completeTask("ws-a", jan10.id);
  assert.deepEqual(titles(svc.listTasks("ws-a", { status: "DONE", dueBefore: "2026-01-21" })), ["jan-10"]);
  assert.deepEqual(titles(svc.listTasks("ws-a", { status: "OPEN", dueBefore: "2026-01-21" })), ["jan-20"]);
});

test("pagination totals reflect the dueBefore filter", () => {
  const result = seed().listTasks("ws-a", { dueBefore: "2026-01-21", pageSize: 1 });
  assert.equal(result.data.length, 1);
  assert.equal(result.pagination.totalItems, 2);
});

for (const bad of ["2026-02-30", "soon", 20260121]) {
  test(`invalid dueBefore ${JSON.stringify(bad)} is rejected`, () => {
    assertValidationError(() => seed().listTasks("ws-a", { dueBefore: bad }));
  });
}

test("existing behavior is preserved without dueBefore", () => {
  const svc = seed();
  svc.createTask("ws-a", { title: "no-date" });
  assert.deepEqual(titles(svc.listTasks("ws-a")), ["feb-01", "jan-10", "jan-20", "no-date"]);
  assertValidationError(() => svc.listTasks("ws-a", { status: "ARCHIVED" }));
  assertValidationError(() => svc.createTask("ws-a", { title: "   " }));
});
