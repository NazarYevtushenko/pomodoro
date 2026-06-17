// Fullscreen focus overlay: circular timer, task picker, white noise.
import { getState, getTask, updateSettings, addTask, toggleTask, deleteTask } from "../store.js";
import {
  getTimer,
  subscribeTimer,
  startFocus,
  toggle,
  stop,
  skip,
  setTask,
} from "../pomodoro.js";
import { tasksForView } from "../taskFilters.js";
import { formatClock, esc, isSameDay } from "../utils.js";

let overlay = null;
let visible = false;

const PHASE_LABEL = { focus: "Focus", short: "Short Break", long: "Long Break" };

const NOISE = {
  none: null,
  rain: "assets/sounds/rain.mp3",
  forest: "assets/sounds/forest.mp3",
  cafe: "assets/sounds/cafe.mp3",
};

const BG_KEY = "pomodoro.bg";

function loadBg() {
  return localStorage.getItem(BG_KEY) || "";
}

function saveBg(dataUrl) {
  if (dataUrl) localStorage.setItem(BG_KEY, dataUrl);
  else localStorage.removeItem(BG_KEY);
}

function applyBg() {
  if (!overlay) return;
  const bg = loadBg();
  overlay.style.backgroundImage = bg
    ? `linear-gradient(rgba(0,0,0,0.55),rgba(0,0,0,0.75)), url(${bg})`
    : "";
}

// Snapshot for the mini timer widget in the task list.
export function getTimerSnapshot() {
  const t = getTimer();
  return { label: formatClock(t.remaining), running: t.running };
}

export function openFocus(taskId = null, start = false) {
  overlay = document.getElementById("focus-overlay");
  visible = true;
  overlay.classList.remove("hidden");
  if (taskId) {
    if (start) startFocus(taskId);
    else setTask(taskId);
  }
  render();
}

export function closeFocus() {
  visible = false;
  if (overlay) overlay.classList.add("hidden");
}

export function mountFocusOverlay() {
  overlay = document.getElementById("focus-overlay");
  subscribeTimer(() => {
    if (visible) render();
  });
}

function todayFocusMinutes() {
  return (
    getState()
      .sessions.filter((s) => s.type === "focus" && isSameDay(s.startedAt, new Date()))
      .reduce((sum, s) => sum + s.duration, 0) / 60
  );
}

function render() {
  if (!overlay) return;
  const state = getState();
  const t = getTimer();
  const task = t.taskId ? getTask(t.taskId) : null;

  const R = 130;
  const C = 2 * Math.PI * R;
  const offset = C * (1 - t.progress);

  const todayTasks = tasksForView("today");
  const taskItems = todayTasks
    .map(
      (x) => `
      <div class="ft-task ${x.id === t.taskId ? "active" : ""}" data-task="${x.id}">
        <span class="task-check ${x.completed ? "checked" : ""}" data-toggle="${x.id}"></span>
        <span class="ft-task-title">${esc(x.title)}</span>
        <button class="ft-delete" data-delete="${x.id}" title="Удалить">×</button>
      </div>`
    )
    .join("");

  const noiseOptions = Object.keys(NOISE)
    .map(
      (n) =>
        `<option value="${n}" ${n === state.settings.whiteNoise ? "selected" : ""}>${
          n === "none" ? "Off" : n[0].toUpperCase() + n.slice(1)
        }</option>`
    )
    .join("");

  const hasBg = !!loadBg();

  overlay.innerHTML = `
    <div class="focus-bar">
      <button class="icon-btn light" data-act="close" title="Back">⌄</button>
      <span class="focus-phase">${PHASE_LABEL[t.phase]}</span>
      <div class="focus-bar-right">
        <label class="icon-btn light focus-bg-btn" title="${hasBg ? "Изменить фон" : "Загрузить фоновое изображение"}">
          🖼
          <input type="file" accept="image/*" data-bg-upload style="display:none">
        </label>
        ${hasBg ? `<button class="icon-btn light" data-act="clear-bg" title="Убрать фон">✕</button>` : ""}
      </div>
    </div>

    <div class="focus-main">
      <div class="focus-task-name">${task ? esc(task.title) : "Please select a task..."}</div>

      <div class="focus-clock">
        <svg viewBox="0 0 300 300" class="focus-ring">
          <circle cx="150" cy="150" r="${R}" class="ring-bg" />
          <circle cx="150" cy="150" r="${R}" class="ring-fg"
            style="stroke-dasharray:${C}; stroke-dashoffset:${offset}" />
        </svg>
        <div class="focus-time">${formatClock(t.remaining)}</div>
      </div>

      <div class="focus-controls">
        ${
          t.running
            ? `<button class="focus-btn" data-act="toggle">❚❚ Pause</button>`
            : `<button class="focus-btn" data-act="toggle">▶ ${
                t.remaining < t.totalSec ? "Resume" : "Start to Focus"
              }</button>`
        }
        <button class="icon-btn light" data-act="stop" title="Stop">■</button>
        <button class="icon-btn light" data-act="skip" title="Skip phase">»</button>
      </div>

      <div class="focus-modes">
        <label class="focus-mode">
          🎵 White Noise
          <select class="field" data-noise>${noiseOptions}</select>
        </label>
      </div>
    </div>

    <aside class="focus-side">
      <div class="fs-card">
        <div class="fs-card-title">Focus Time of Today</div>
        <div class="fs-big accent">${Math.round(todayFocusMinutes())}<span>m</span></div>
      </div>
      <div class="fs-card">
        <div class="fs-card-title">Today</div>
        <div class="ft-list">${taskItems || '<div class="dim">No tasks</div>'}</div>
        <div class="ft-add-row">
          <input class="ft-add-input" placeholder="Добавить задачу..." data-add-task />
        </div>
      </div>
    </aside>
  `;

  applyBg();

  overlay.querySelector("[data-act=close]").addEventListener("click", closeFocus);
  overlay.querySelector("[data-act=toggle]").addEventListener("click", () => {
    const cur = getTimer();
    if (!cur.running && cur.remaining === cur.totalSec) startFocus(cur.taskId);
    else toggle();
  });
  overlay.querySelector("[data-act=stop]").addEventListener("click", stop);
  overlay.querySelector("[data-act=skip]").addEventListener("click", skip);

  const clearBgBtn = overlay.querySelector("[data-act=clear-bg]");
  if (clearBgBtn) {
    clearBgBtn.addEventListener("click", () => {
      saveBg("");
      applyBg();
      render();
    });
  }

  overlay.querySelector("[data-bg-upload]").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      saveBg(ev.target.result);
      applyBg();
      render();
    };
    reader.readAsDataURL(file);
  });

  overlay.querySelectorAll("[data-task]").forEach((el) =>
    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-toggle]") || e.target.closest("[data-delete]")) return;
      setTask(el.dataset.task);
      render();
    })
  );

  overlay.querySelectorAll("[data-toggle]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTask(el.dataset.toggle);
      render();
    })
  );

  overlay.querySelectorAll("[data-delete]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteTask(el.dataset.delete);
      render();
    })
  );

  overlay.querySelector("[data-noise]").addEventListener("change", (e) => {
    setWhiteNoise(e.target.value);
  });

  const addInput = overlay.querySelector("[data-add-task]");
  addInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && addInput.value.trim()) {
      const today = new Date();
      today.setHours(23, 59, 59, 0);
      addTask({ title: addInput.value.trim(), dueDate: today.toISOString() });
      render();
    }
  });
}

function setWhiteNoise(name) {
  const audio = document.getElementById("noise-audio");
  const src = NOISE[name];
  if (!src) {
    audio.pause();
    audio.removeAttribute("src");
  } else {
    audio.src = src;
    audio.play().catch(() => {});
  }
  updateSettings({ whiteNoise: name });
}
