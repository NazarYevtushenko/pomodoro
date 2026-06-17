// localStorage persistence + JSON export/import.
import { uid } from "./utils.js";

const KEY = "pomodoro.state";

export const DEFAULT_SETTINGS = {
  pomodoroLength: 25,
  shortBreak: 5,
  longBreak: 15,
  longBreakAfter: 4,
  autoStartNext: false,
  autoStartBreak: false,
  disableBreak: false,
  alarmSound: "bell",
  whiteNoise: "none",
  theme: "dark",
  dailyGoalHours: 3,
};

// First-run seed data (mirrors the screenshot).
function seedState() {
  const proj = { id: "tasks", name: "Tasks", color: "#4a90e2" };
  const now = Date.now();
  const today = new Date();
  today.setHours(9, 0, 0, 0);
  const due = today.toISOString();

  const mk = (title) => ({
    id: uid(),
    title,
    projectId: proj.id,
    dueDate: due,
    estPomodoros: 0,
    donePomodoros: 0,
    completed: false,
    completedAt: null,
    subtasks: [],
    note: "",
    reminder: "none",
    repeat: "none",
    tags: [],
    createdAt: now,
  });

  return {
    version: 1,
    projects: [proj],
    tasks: [
      mk("Добавить betbuilder hero"),
      mk("Сделать скриншоты"),
      mk("Решить с новым betbuilder"),
    ],
    sessions: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function normalize(state) {
  if (!state || typeof state !== "object") return seedState();
  return {
    version: state.version || 1,
    projects: Array.isArray(state.projects) ? state.projects : [],
    tasks: Array.isArray(state.tasks) ? state.tasks : [],
    sessions: Array.isArray(state.sessions) ? state.sessions : [],
    settings: { ...DEFAULT_SETTINGS, ...(state.settings || {}) },
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seedState();
    return normalize(JSON.parse(raw));
  } catch (e) {
    console.warn("Failed to load state, seeding fresh.", e);
    return seedState();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Failed to persist state", e);
  }
}

export function exportJSON(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pomodoro-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Returns a normalized state from a parsed JSON file, or throws.
export function importJSON(text) {
  const parsed = JSON.parse(text);
  return normalize(parsed);
}
