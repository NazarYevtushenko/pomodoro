// Settings modal: Pomodoro timer, Appearance (themes), Projects, About.
import {
  getState,
  updateSettings,
  addProject,
  deleteProject,
} from "../store.js";
import { syncDurations } from "../pomodoro.js";
import { exportJSON } from "../storage.js";
import { esc } from "../utils.js";

let modal = null;
let activeSection = "timer";

const THEMES = [
  { id: "dark", name: "Dark" },
  { id: "light", name: "Light" },
  { id: "forest", name: "Forest" },
  { id: "ocean", name: "Ocean" },
  { id: "sunset", name: "Sunset" },
  { id: "auto", name: "System" },
];

const SECTIONS = [
  { id: "account", icon: "👤", name: "Account" },
  { id: "premium", icon: "👑", name: "Premium" },
  { id: "general", icon: "⚙️", name: "General" },
  { id: "timer", icon: "⏱️", name: "Pomodoro Timer" },
  { id: "projects", icon: "≣", name: "Projects" },
  { id: "appearance", icon: "🎨", name: "Appearance" },
  { id: "about", icon: "ℹ️", name: "About" },
];

export function openSettings() {
  modal = document.getElementById("settings-modal");
  modal.classList.remove("hidden");
  render();
}

export function closeSettings() {
  if (modal) modal.classList.add("hidden");
}

export function mountSettings() {
  modal = document.getElementById("settings-modal");
}

// Apply theme immediately (handles "auto").
function applyTheme(theme) {
  if (theme === "auto") {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  } else {
    document.documentElement.dataset.theme = theme;
  }
}

function render() {
  if (!modal) return;
  const s = getState().settings;

  const nav = SECTIONS.map(
    (sec) =>
      `<button class="set-nav ${sec.id === activeSection ? "on" : ""}" data-sec="${sec.id}">
        <span>${sec.icon}</span> ${sec.name}
      </button>`
  ).join("");

  modal.innerHTML = `
    <div class="modal" role="dialog">
      <div class="modal-head">
        <h2>Settings</h2>
        <button class="icon-btn" data-act="close">✕</button>
      </div>
      <div class="modal-body">
        <nav class="set-nav-list">${nav}</nav>
        <div class="set-content">${sectionContent(activeSection, s)}</div>
      </div>
    </div>
  `;

  modal.querySelector("[data-act=close]").addEventListener("click", closeSettings);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeSettings();
  });
  modal.querySelectorAll("[data-sec]").forEach((b) =>
    b.addEventListener("click", () => {
      activeSection = b.dataset.sec;
      render();
    })
  );

  wireSection(activeSection);
}

function sectionContent(section, s) {
  switch (section) {
    case "timer":
      return timerSection(s);
    case "appearance":
      return appearanceSection(s);
    case "projects":
      return projectsSection();
    case "about":
      return `<div class="set-about">
        <h3>Focus Pomodoro</h3>
        <p class="dim">A local-first Pomodoro & task app. Vanilla JS, no backend.</p>
        <button class="pill-btn" data-act="export">Export backup (JSON)</button>
      </div>`;
    default:
      return `<div class="set-placeholder">
        <p class="dim">This section ("${section}") requires an account / cloud sync,
        which isn't part of this offline version.</p>
      </div>`;
  }
}

function numberSelect(name, value, options, suffix = "") {
  const opts = options
    .map((o) => `<option value="${o}" ${o === value ? "selected" : ""}>${o} ${suffix}</option>`)
    .join("");
  return `<select class="field" data-num="${name}">${opts}</select>`;
}

function timerSection(s) {
  const row = (label, control) =>
    `<div class="set-row"><span>${label}</span>${control}</div>`;
  const toggle = (name, on) =>
    `<button class="switch ${on ? "on" : ""}" data-toggle="${name}"></button>`;

  return `
    ${row("Pomodoro Length", numberSelect("pomodoroLength", s.pomodoroLength, [15, 20, 25, 30, 35, 40, 45, 50, 60], "Minutes"))}
    ${row("Short Break Length", numberSelect("shortBreak", s.shortBreak, [3, 5, 10, 15], "Minutes"))}
    ${row("Long Break Length", numberSelect("longBreak", s.longBreak, [10, 15, 20, 25, 30], "Minutes"))}
    ${row("Long Break After", numberSelect("longBreakAfter", s.longBreakAfter, [2, 3, 4, 5, 6], "Pomodoros"))}
    <hr class="set-sep" />
    ${row("Auto Start of Next Pomodoro", toggle("autoStartNext", s.autoStartNext))}
    ${row("Auto Start of Break", toggle("autoStartBreak", s.autoStartBreak))}
    ${row("Disable Break", toggle("disableBreak", s.disableBreak))}
    <hr class="set-sep" />
    ${row("Daily Focus Goal", numberSelect("dailyGoalHours", s.dailyGoalHours, [1, 2, 3, 4, 5, 6, 8], "Hours"))}
  `;
}

function appearanceSection(s) {
  const tiles = THEMES.map(
    (t) => `
    <button class="theme-tile ${t.id === s.theme ? "on" : ""}" data-theme-pick="${t.id}">
      <span class="theme-swatch" data-swatch="${t.id}"></span>
      <span>${t.name}</span>
    </button>`
  ).join("");
  return `<div class="set-section-title">Theme</div><div class="theme-grid">${tiles}</div>`;
}

function projectsSection() {
  const items = getState()
    .projects.map(
      (p) => `
      <div class="set-project">
        <span class="project-dot" style="background:${esc(p.color)}"></span>
        <span>${esc(p.name)}</span>
        <button class="icon-btn" data-del-project="${p.id}" title="Delete">🗑️</button>
      </div>`
    )
    .join("");
  return `
    ${items}
    <button class="pill-btn" data-act="add-project" style="margin-top:12px">＋ Add Project</button>
  `;
}

function wireSection(section) {
  // numeric selects
  modal.querySelectorAll("[data-num]").forEach((sel) =>
    sel.addEventListener("change", () => {
      updateSettings({ [sel.dataset.num]: Number(sel.value) });
      syncDurations();
    })
  );

  // toggles
  modal.querySelectorAll("[data-toggle]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const key = btn.dataset.toggle;
      updateSettings({ [key]: !getState().settings[key] });
      render();
    })
  );

  // theme tiles
  modal.querySelectorAll("[data-theme-pick]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const theme = btn.dataset.themePick;
      updateSettings({ theme });
      applyTheme(theme);
      render();
    })
  );
  // paint swatches
  modal.querySelectorAll("[data-swatch]").forEach((sw) => {
    const t = sw.dataset.swatch;
    sw.style.background = themePreview(t);
  });

  // projects
  modal.querySelectorAll("[data-del-project]").forEach((b) =>
    b.addEventListener("click", () => {
      if (confirm("Delete project? Its tasks move to another project.")) {
        deleteProject(b.dataset.delProject);
        render();
      }
    })
  );
  const addBtn = modal.querySelector("[data-act=add-project]");
  if (addBtn)
    addBtn.addEventListener("click", () => {
      const name = prompt("Project name:");
      if (name) {
        addProject(name);
        render();
      }
    });

  const exp = modal.querySelector("[data-act=export]");
  if (exp) exp.addEventListener("click", () => exportJSON(getState()));
}

// Small gradient preview per theme for the swatch.
function themePreview(theme) {
  const map = {
    dark: "linear-gradient(135deg,#242528,#e23b3b)",
    light: "linear-gradient(135deg,#ffffff,#e23b3b)",
    forest: "linear-gradient(135deg,#1b2520,#2e9e6b)",
    ocean: "linear-gradient(135deg,#18222f,#3d8bd4)",
    sunset: "linear-gradient(135deg,#271d2e,#e8743b)",
    auto: "linear-gradient(135deg,#242528,#ffffff)",
  };
  return map[theme] || map.dark;
}
