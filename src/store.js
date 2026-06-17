// Central state store: single source of truth + pub/sub + persistence.
import { load, save } from "./storage.js";
import { uid } from "./utils.js";

let state = load();
const subscribers = new Set();

export function getState() {
  return state;
}

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

function emit() {
  save(state);
  subscribers.forEach((fn) => fn(state));
}

// Replace whole state (used by import).
export function replaceState(next) {
  state = next;
  emit();
}

// ---- Task actions ----

export function addTask({ title, projectId, estPomodoros = 0, dueDate = null }) {
  if (!title || !title.trim()) return;
  state.tasks.unshift({
    id: uid(),
    title: title.trim(),
    projectId: projectId || state.projects[0]?.id || "tasks",
    dueDate,
    estPomodoros,
    donePomodoros: 0,
    completed: false,
    completedAt: null,
    subtasks: [],
    note: "",
    reminder: "none",
    repeat: "none",
    tags: [],
    createdAt: Date.now(),
  });
  emit();
}

export function getTask(id) {
  return state.tasks.find((t) => t.id === id) || null;
}

export function updateTask(id, patch) {
  const t = getTask(id);
  if (!t) return;
  Object.assign(t, patch);
  emit();
}

export function toggleTask(id) {
  const t = getTask(id);
  if (!t) return;
  t.completed = !t.completed;
  t.completedAt = t.completed ? Date.now() : null;
  emit();
}

export function deleteTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id);
  emit();
}

// ---- Subtasks ----

export function addSubtask(taskId, title) {
  const t = getTask(taskId);
  if (!t || !title.trim()) return;
  t.subtasks.push({ id: uid(), title: title.trim(), done: false });
  emit();
}

export function toggleSubtask(taskId, subId) {
  const t = getTask(taskId);
  const s = t?.subtasks.find((x) => x.id === subId);
  if (!s) return;
  s.done = !s.done;
  emit();
}

export function deleteSubtask(taskId, subId) {
  const t = getTask(taskId);
  if (!t) return;
  t.subtasks = t.subtasks.filter((x) => x.id !== subId);
  emit();
}

// ---- Projects ----

export function addProject(name, color = "#4a90e2") {
  if (!name || !name.trim()) return null;
  const p = { id: uid(), name: name.trim(), color };
  state.projects.push(p);
  emit();
  return p;
}

export function getProject(id) {
  return state.projects.find((p) => p.id === id) || null;
}

export function deleteProject(id) {
  if (state.projects.length <= 1) return; // keep at least one
  const fallback = state.projects.find((p) => p.id !== id)?.id;
  state.tasks.forEach((t) => {
    if (t.projectId === id) t.projectId = fallback;
  });
  state.projects = state.projects.filter((p) => p.id !== id);
  emit();
}

// ---- Sessions (focus records) ----

// duration in seconds, type: focus | short | long
export function addSession({ taskId, startedAt, duration, type }) {
  state.sessions.push({
    id: uid(),
    taskId: taskId || null,
    startedAt: startedAt || Date.now(),
    duration,
    type,
  });
  // count a completed focus pomodoro on the task
  if (type === "focus" && taskId) {
    const t = getTask(taskId);
    if (t) t.donePomodoros += 1;
  }
  emit();
}

// ---- Settings ----

export function updateSettings(patch) {
  Object.assign(state.settings, patch);
  emit();
}
