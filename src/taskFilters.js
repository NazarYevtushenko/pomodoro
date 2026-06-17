// Shared task filtering + metric helpers used by the sidebar and task list.
import { getState } from "./store.js";
import {
  isToday,
  isTomorrow,
  isThisWeek,
  startOfDay,
  isSameDay,
} from "./utils.js";

// Smart views available in the sidebar.
export const SMART_VIEWS = [
  { id: "today", label: "Today", icon: "☀️" },
  { id: "tomorrow", label: "Tomorrow", icon: "🌤️" },
  { id: "week", label: "This Week", icon: "📅" },
  { id: "planned", label: "Planned", icon: "🗓️" },
  { id: "events", label: "Events", icon: "📆" },
  { id: "completed", label: "Completed", icon: "✅" },
];

// Does a task belong to a given view (ignoring completed-state where relevant)?
export function taskMatchesView(task, view, param) {
  switch (view) {
    case "today":
      return !task.completed && (isToday(task.dueDate) || isOverdue(task));
    case "tomorrow":
      return !task.completed && isTomorrow(task.dueDate);
    case "week":
      return !task.completed && isThisWeek(task.dueDate);
    case "planned":
      return !task.completed && !!task.dueDate;
    case "events":
      return !task.completed && !!task.dueDate;
    case "completed":
      return task.completed;
    case "project":
      return task.projectId === param;
    default:
      return task.projectId === view; // fallback: treat view as project id
  }
}

function isOverdue(task) {
  if (!task.dueDate) return false;
  return new Date(task.dueDate).getTime() < startOfDay().getTime();
}

// Tasks for a view, sorted (active first, then by due date).
export function tasksForView(view, param) {
  const { tasks } = getState();
  return tasks
    .filter((t) => taskMatchesView(t, view, param))
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return da - db;
    });
}

// Count of incomplete tasks shown in a sidebar badge.
export function viewCount(view, param) {
  return tasksForView(view, param).filter((t) =>
    view === "completed" ? true : !t.completed
  ).length;
}

// Sum of estimated minutes for a view (uses pomodoroLength setting).
export function viewEstimatedMinutes(view, param) {
  const len = getState().settings.pomodoroLength || 25;
  return tasksForView(view, param)
    .filter((t) => !t.completed)
    .reduce((sum, t) => sum + (t.estPomodoros || 0) * len, 0);
}

// Header metrics for the task-list view.
export function viewMetrics(view, param) {
  const { sessions, settings } = getState();
  const list = tasksForView(view, param);
  const active = list.filter((t) => !t.completed);
  const len = settings.pomodoroLength || 25;

  const estimated = active.reduce(
    (s, t) => s + (t.estPomodoros || 0) * len,
    0
  );
  const completed = list.filter((t) => t.completed).length;

  // Elapsed focus time today across the tasks in this view.
  const ids = new Set(list.map((t) => t.id));
  const elapsed =
    sessions
      .filter(
        (s) =>
          s.type === "focus" &&
          isSameDay(s.startedAt, new Date()) &&
          (s.taskId == null || ids.has(s.taskId))
      )
      .reduce((s, x) => s + x.duration, 0) / 60;

  return {
    estimated,
    toComplete: active.length,
    elapsed,
    completed,
  };
}
