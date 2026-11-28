export class TaskError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "TaskError";
    this.code = code;
  }
}

const STATUSES = ["OPEN", "DONE"];
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

function requireText(value, field, maxLength) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TaskError("VALIDATION_ERROR", `${field} must be a non-empty string`);
  }
  if (value.trim().length > maxLength) {
    throw new TaskError("VALIDATION_ERROR", `${field} must be at most ${maxLength} characters`);
  }
  return value.trim();
}

function requireStatus(value) {
  if (!STATUSES.includes(value)) {
    throw new TaskError("VALIDATION_ERROR", `status must be one of ${STATUSES.join(", ")}`);
  }
  return value;
}

function requirePositiveInteger(value, field, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new TaskError("VALIDATION_ERROR", `${field} must be an integer between 1 and ${max}`);
  }
  return value;
}

export class TaskService {
  constructor({ now = () => new Date() } = {}) {
    this.now = now;
    this.tasks = new Map();
    this.nextId = 1;
  }

  createTask(workspaceId, input = {}) {
    const workspace = requireText(workspaceId, "workspaceId", 64);
    const title = requireText(input.title, "title", 200);
    const task = {
      id: `task-${this.nextId}`,
      workspaceId: workspace,
      title,
      status: "OPEN",
      createdAt: this.now().toISOString(),
    };
    this.nextId += 1;
    this.tasks.set(task.id, task);
    return { ...task };
  }

  completeTask(workspaceId, taskId) {
    const task = this.tasks.get(taskId);
    if (!task || task.workspaceId !== workspaceId) {
      throw new TaskError("NOT_FOUND", `Task not found: ${taskId}`);
    }
    task.status = "DONE";
    return { ...task };
  }

  listTasks(workspaceId, query = {}) {
    const workspace = requireText(workspaceId, "workspaceId", 64);
    const status = query.status === undefined ? undefined : requireStatus(query.status);
    const page = query.page === undefined ? 1 : requirePositiveInteger(query.page, "page");
    const pageSize =
      query.pageSize === undefined ? DEFAULT_PAGE_SIZE : requirePositiveInteger(query.pageSize, "pageSize", MAX_PAGE_SIZE);

    const matching = [...this.tasks.values()]
      .filter((task) => task.workspaceId === workspace)
      .filter((task) => status === undefined || task.status === status);

    const start = (page - 1) * pageSize;
    return {
      data: matching.slice(start, start + pageSize).map((task) => ({ ...task })),
      pagination: { page, pageSize, totalItems: matching.length },
    };
  }
}
