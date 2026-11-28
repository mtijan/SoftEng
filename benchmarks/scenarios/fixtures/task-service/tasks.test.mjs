import test from "node:test";
import assert from "node:assert/strict";
import { TaskService, TaskError } from "./tasks.mjs";

const fixedClock = () => new Date("2026-01-05T09:00:00.000Z");

function isValidationError(err) {
  return err instanceof TaskError && err.code === "VALIDATION_ERROR";
}

test("creates an open task in a workspace", () => {
  const svc = new TaskService({ now: fixedClock });
  const task = svc.createTask("ws-a", { title: "  Write release notes  " });
  assert.equal(task.title, "Write release notes");
  assert.equal(task.status, "OPEN");
  assert.equal(task.workspaceId, "ws-a");
  assert.equal(task.createdAt, "2026-01-05T09:00:00.000Z");
});

test("rejects a missing or blank title", () => {
  const svc = new TaskService();
  assert.throws(() => svc.createTask("ws-a", {}), isValidationError);
  assert.throws(() => svc.createTask("ws-a", { title: "   " }), isValidationError);
});

test("lists only the requested workspace's tasks", () => {
  const svc = new TaskService();
  svc.createTask("ws-a", { title: "A1" });
  svc.createTask("ws-b", { title: "B1" });
  const result = svc.listTasks("ws-a");
  assert.deepEqual(result.data.map((t) => t.title), ["A1"]);
  assert.equal(result.pagination.totalItems, 1);
});

test("filters by status and rejects an unknown status", () => {
  const svc = new TaskService();
  const first = svc.createTask("ws-a", { title: "A1" });
  svc.createTask("ws-a", { title: "A2" });
  svc.completeTask("ws-a", first.id);
  assert.deepEqual(svc.listTasks("ws-a", { status: "DONE" }).data.map((t) => t.title), ["A1"]);
  assert.throws(() => svc.listTasks("ws-a", { status: "ARCHIVED" }), isValidationError);
});

test("paginates with a bounded page size", () => {
  const svc = new TaskService();
  for (let i = 1; i <= 5; i += 1) svc.createTask("ws-a", { title: `A${i}` });
  const page2 = svc.listTasks("ws-a", { page: 2, pageSize: 2 });
  assert.deepEqual(page2.data.map((t) => t.title), ["A3", "A4"]);
  assert.deepEqual(page2.pagination, { page: 2, pageSize: 2, totalItems: 5 });
  assert.throws(() => svc.listTasks("ws-a", { pageSize: 51 }), isValidationError);
});

test("cannot complete another workspace's task", () => {
  const svc = new TaskService();
  const task = svc.createTask("ws-a", { title: "A1" });
  assert.throws(
    () => svc.completeTask("ws-b", task.id),
    (err) => err instanceof TaskError && err.code === "NOT_FOUND"
  );
});
