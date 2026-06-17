// Right-hand detail panel for the selected task.
import {
  getState,
  getTask,
  getProject,
  updateTask,
  toggleTask,
  deleteTask,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
} from "../store.js";
import { getUI, setUI } from "../ui.js";
import {
  formatLongDate,
  formatShortDate,
  toDateInput,
  esc,
} from "../utils.js";
import { openFocus } from "./timer.js";

export function renderDetail(el) {
  const ui = getUI();
  const task = ui.selectedTaskId ? getTask(ui.selectedTaskId) : null;

  if (!task) {
    el.classList.add("hidden");
    el.innerHTML = "";
    return;
  }
  el.classList.remove("hidden");

  const state = getState();
  const proj = getProject(task.projectId);
  const len = state.settings.pomodoroLength || 25;

  const projectOptions = state.projects
    .map(
      (p) =>
        `<option value="${p.id}" ${p.id === task.projectId ? "selected" : ""}>${esc(p.name)}</option>`
    )
    .join("");

  const repeatOptions = ["none", "daily", "weekly", "monthly"]
    .map(
      (r) =>
        `<option value="${r}" ${r === task.repeat ? "selected" : ""}>${r === "none" ? "None" : r[0].toUpperCase() + r.slice(1)}</option>`
    )
    .join("");

  const subtasks = task.subtasks
    .map(
      (s) => `
      <div class="subtask ${s.done ? "done" : ""}" data-sub="${s.id}">
        <button class="task-check ${s.done ? "checked" : ""}" data-sub-check></button>
        <span>${esc(s.title)}</span>
        <button class="subtask-del" data-sub-del>✕</button>
      </div>`
    )
    .join("");

  el.innerHTML = `
    <div class="detail-header">
      <button class="task-check ${task.completed ? "checked" : ""}" data-check></button>
      <textarea class="detail-title" rows="1" data-title>${esc(task.title)}</textarea>
      <button class="icon-btn detail-flag" data-act="focus" title="Focus this task">▶</button>
    </div>

    <div class="detail-row">
      <span class="dr-icon">🍅</span>
      <span class="dr-label">Pomodoro</span>
      <span class="dr-value">
        <button class="step" data-est-dec>−</button>
        ${task.donePomodoros}/${task.estPomodoros || 0}
        <button class="step" data-est-inc>＋</button>
        <span class="dim"> = ${task.estPomodoros * len || 0}m</span>
      </span>
    </div>

    <div class="detail-row">
      <span class="dr-icon">📅</span>
      <span class="dr-label">Due Date</span>
      <input type="date" value="${toDateInput(task.dueDate)}" data-due />
    </div>

    <div class="detail-row">
      <span class="dr-icon">≣</span>
      <span class="dr-label">Project</span>
      <select data-project>${projectOptions}</select>
    </div>

    <div class="detail-row">
      <span class="dr-icon">🔁</span>
      <span class="dr-label">Repeat</span>
      <select data-repeat>${repeatOptions}</select>
    </div>

    <div class="subtasks">
      ${subtasks}
      <div class="add-sub">
        <span>＋</span>
        <input type="text" placeholder="Add a subtask..." data-add-sub />
      </div>
    </div>

    <textarea class="detail-note" placeholder="Add a note..." data-note>${esc(task.note)}</textarea>

    <div class="detail-footer">
      <span>Created on ${formatShortDate(task.createdAt)}</span>
      <div class="footer-actions">
        <button class="icon-btn" data-act="delete" title="Delete">🗑️</button>
        <button class="icon-btn" data-act="close" title="Close">✕</button>
      </div>
    </div>
  `;

  const id = task.id;

  // title autosize + save on blur
  const titleEl = el.querySelector("[data-title]");
  const autosize = () => {
    titleEl.style.height = "auto";
    titleEl.style.height = titleEl.scrollHeight + "px";
  };
  autosize();
  titleEl.addEventListener("input", autosize);
  titleEl.addEventListener("blur", () => {
    const v = titleEl.value.trim();
    if (v && v !== task.title) updateTask(id, { title: v });
  });

  el.querySelector("[data-check]").addEventListener("click", () => toggleTask(id));
  el.querySelector("[data-est-inc]").addEventListener("click", () =>
    updateTask(id, { estPomodoros: (task.estPomodoros || 0) + 1 })
  );
  el.querySelector("[data-est-dec]").addEventListener("click", () =>
    updateTask(id, { estPomodoros: Math.max(0, (task.estPomodoros || 0) - 1) })
  );
  el.querySelector("[data-due]").addEventListener("change", (e) =>
    updateTask(id, {
      dueDate: e.target.value ? new Date(e.target.value).toISOString() : null,
    })
  );
  el.querySelector("[data-project]").addEventListener("change", (e) =>
    updateTask(id, { projectId: e.target.value })
  );
  el.querySelector("[data-repeat]").addEventListener("change", (e) =>
    updateTask(id, { repeat: e.target.value })
  );

  const noteEl = el.querySelector("[data-note]");
  noteEl.addEventListener("blur", () => updateTask(id, { note: noteEl.value }));

  // subtasks
  el.querySelectorAll("[data-sub]").forEach((row) => {
    const subId = row.dataset.sub;
    row.querySelector("[data-sub-check]").addEventListener("click", () =>
      toggleSubtask(id, subId)
    );
    row.querySelector("[data-sub-del]").addEventListener("click", () =>
      deleteSubtask(id, subId)
    );
  });
  const addSubEl = el.querySelector("[data-add-sub]");
  addSubEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && addSubEl.value.trim()) {
      addSubtask(id, addSubEl.value);
    }
  });

  el.querySelector("[data-act=focus]").addEventListener("click", () => openFocus(id, true));
  el.querySelector("[data-act=delete]").addEventListener("click", () => {
    if (confirm("Delete this task?")) {
      deleteTask(id);
      setUI({ selectedTaskId: null });
    }
  });
  el.querySelector("[data-act=close]").addEventListener("click", () =>
    setUI({ selectedTaskId: null })
  );
}
