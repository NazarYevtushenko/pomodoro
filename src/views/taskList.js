// Main task list view: header metrics, add-task bar, task rows, mini timer.
import { getState, addTask, toggleTask } from "../store.js";
import { getUI, setUI } from "../ui.js";
import { getProject } from "../store.js";
import {
  SMART_VIEWS,
  tasksForView,
  viewMetrics,
} from "../taskFilters.js";
import { formatMinutes, formatShortDate, esc } from "../utils.js";
import { openFocus, getTimerSnapshot } from "./timer.js";

function viewTitle(route) {
  const smart = SMART_VIEWS.find((v) => v.id === route.view);
  if (smart) return smart.label;
  if (route.view === "project") return getProject(route.param)?.name || "Project";
  return "Tasks";
}

export function renderTaskList(el, route) {
  const ui = getUI();
  const list = tasksForView(route.view, route.param);
  const active = list.filter((t) => !t.completed);
  const done = list.filter((t) => t.completed);
  const m = viewMetrics(route.view, route.param);
  const title = viewTitle(route);

  const metricCard = (value, unit, label) => `
    <div class="metric">
      <div class="metric-value accent">${value}<span class="metric-unit">${unit}</span></div>
      <div class="metric-label">${label}</div>
    </div>`;

  const pomoPicker = [1, 2, 3, 4, 5]
    .map((n) => `<button class="pomo-pick" data-est="${n}" title="${n} pomodoro">🍅</button>`)
    .join("");

  const renderRow = (t) => {
    const p = getProject(t.projectId);
    const selected = ui.selectedTaskId === t.id ? "selected" : "";
    const checked = t.completed ? "checked" : "";
    const pomo =
      t.estPomodoros || t.donePomodoros
        ? `<span class="row-pomo">${t.donePomodoros}/${t.estPomodoros || 0}🍅</span>`
        : "";
    return `
      <li class="task-row ${selected} ${t.completed ? "done" : ""}" data-id="${t.id}">
        <button class="task-check ${checked}" data-check title="Complete"></button>
        <button class="task-play" data-play title="Start focus">▶</button>
        <span class="task-title">${esc(t.title)}</span>
        ${pomo}
        <span class="task-date" style="color:${p ? esc(p.color) : ""}">
          ${formatShortDate(t.dueDate)}
        </span>
      </li>`;
  };

  const timer = getTimerSnapshot();

  el.innerHTML = `
    <div class="list-header">
      <h1 class="view-title">${esc(title)}</h1>
      <button class="icon-btn" data-act="sort" title="Sort">⇅</button>
    </div>

    <div class="metrics">
      ${metricCard(m.estimated ? Math.round(m.estimated) : 0, "m", "Estimated Time")}
      ${metricCard(m.toComplete, "", "Tasks to be Completed")}
      ${metricCard(m.elapsed ? Math.round(m.elapsed) : 0, "m", "Elapsed Time")}
      ${metricCard(m.completed, "", "Completed Tasks")}
    </div>

    <div class="add-task">
      <span class="add-plus">＋</span>
      <input type="text" class="add-input" placeholder='Add a task, press「Enter」to save' data-add />
      <div class="pomo-picker">${pomoPicker}</div>
    </div>

    <div class="tasks-section">
      <div class="section-label">Tasks · ${formatMinutes(m.estimated)}</div>
      <ul class="task-list">
        ${active.map(renderRow).join("") || `<li class="empty-hint">No tasks here yet.</li>`}
      </ul>
    </div>

    ${
      done.length
        ? `<div class="completed-toggle">
             <button class="pill-btn" data-act="toggle-completed">
               ${ui.showCompleted ? "Hide" : "Show"} Completed Tasks ${ui.showCompleted ? "▲" : "▼"}
             </button>
           </div>
           ${
             ui.showCompleted
               ? `<ul class="task-list completed-list">${done.map(renderRow).join("")}</ul>`
               : ""
           }`
        : ""
    }

    <div class="mini-timer" data-act="open-focus">
      <span class="mini-time">${timer.label}</span>
      <button class="mini-play">${timer.running ? "❚❚" : "▶"}</button>
    </div>
  `;

  let pendingEst = 0;

  // pomodoro estimate picker highlight
  el.querySelectorAll(".pomo-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      pendingEst = Number(btn.dataset.est);
      el.querySelectorAll(".pomo-pick").forEach((b, i) =>
        b.classList.toggle("on", i < pendingEst)
      );
    });
  });

  // add task
  const addInput = el.querySelector("[data-add]");
  addInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && addInput.value.trim()) {
      const projectId = route.view === "project" ? route.param : undefined;
      // default due date for "today/tomorrow/week" smart views
      let dueDate = null;
      if (route.view === "today") dueDate = new Date().toISOString();
      else if (route.view === "tomorrow") {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        dueDate = d.toISOString();
      }
      addTask({ title: addInput.value, projectId, estPomodoros: pendingEst, dueDate });
    }
  });

  // task rows
  el.querySelectorAll(".task-row").forEach((row) => {
    const id = row.dataset.id;
    row.querySelector("[data-check]").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTask(id);
    });
    row.querySelector("[data-play]").addEventListener("click", (e) => {
      e.stopPropagation();
      openFocus(id, true);
    });
    row.addEventListener("click", () =>
      setUI({ selectedTaskId: ui.selectedTaskId === id ? null : id })
    );
  });

  const toggleBtn = el.querySelector("[data-act=toggle-completed]");
  if (toggleBtn)
    toggleBtn.addEventListener("click", () =>
      setUI({ showCompleted: !ui.showCompleted })
    );

  el.querySelector("[data-act=open-focus]").addEventListener("click", () =>
    openFocus()
  );
}
