// Left navigation: smart views, projects, backup + focus/settings actions.
import { getState, addProject, replaceState } from "../store.js";
import { parseHash, navigate } from "../router.js";
import {
  SMART_VIEWS,
  viewCount,
  viewEstimatedMinutes,
} from "../taskFilters.js";
import { formatMinutes, esc } from "../utils.js";
import { exportJSON, importJSON } from "../storage.js";
import { openFocus } from "./timer.js";
import { openSettings } from "./settings.js";

export function renderSidebar(el) {
  const state = getState();
  const route = parseHash();
  const isActive = (id, param) =>
    (route.view === id && route.param === param) ||
    (id === "project" && route.view === "project" && route.param === param);

  const smartItems = SMART_VIEWS.map((v) => {
    const count = viewCount(v.id);
    const mins = viewEstimatedMinutes(v.id);
    const active = route.view === v.id ? "active" : "";
    return `
      <li class="nav-item ${active}" data-nav="${v.id}">
        <span class="nav-icon">${v.icon}</span>
        <span class="nav-label">${v.label}</span>
        <span class="nav-meta">
          <span class="nav-time">${formatMinutes(mins)}</span>
          <span class="nav-count">${count || ""}</span>
        </span>
      </li>`;
  }).join("");

  const projectItems = state.projects
    .map((p) => {
      const count = viewCount("project", p.id);
      const mins = viewEstimatedMinutes("project", p.id);
      const active = route.view === "project" && route.param === p.id ? "active" : "";
      return `
        <li class="nav-item ${active}" data-nav="project" data-id="${p.id}">
          <span class="nav-icon project-dot" style="background:${esc(p.color)}"></span>
          <span class="nav-label">${esc(p.name)}</span>
          <span class="nav-meta">
            <span class="nav-time">${formatMinutes(mins)}</span>
            <span class="nav-count">${count || ""}</span>
          </span>
        </li>`;
    })
    .join("");

  el.innerHTML = `
    <div class="sidebar-top">
      <div class="account">
        <div class="avatar">👤</div>
        <span class="account-name accent">Sign In | Sign Up</span>
      </div>
      <div class="sidebar-actions">
        <button class="icon-btn" data-act="focus" title="Focus">⏱️</button>
        <button class="icon-btn" data-act="stats" title="Statistics">📊</button>
        <button class="icon-btn" data-act="settings" title="Settings">⚙️</button>
      </div>
    </div>

    <div class="search-box">
      <span>🔍</span>
      <input type="text" placeholder="Search" data-search />
    </div>

    <nav class="nav-scroll">
      <ul class="nav-list">${smartItems}</ul>
      <div class="nav-section-label">Projects</div>
      <ul class="nav-list">${projectItems}</ul>
    </nav>

    <div class="sidebar-bottom">
      <button class="add-project-btn" data-act="add-project">
        <span class="accent">＋</span> Add Project
      </button>
      <div class="backup-actions">
        <button class="icon-btn" data-act="export" title="Export backup">⬆️</button>
        <button class="icon-btn" data-act="import" title="Import backup">⬇️</button>
      </div>
    </div>
  `;

  // ---- events ----
  el.querySelectorAll("[data-nav]").forEach((li) => {
    li.addEventListener("click", () => {
      const nav = li.dataset.nav;
      if (nav === "project") navigate("project/" + li.dataset.id);
      else navigate(nav);
    });
  });

  el.querySelector("[data-act=focus]").addEventListener("click", () => openFocus());
  el.querySelector("[data-act=stats]").addEventListener("click", () =>
    navigate("stats")
  );
  el.querySelector("[data-act=settings]").addEventListener("click", () =>
    openSettings()
  );

  el.querySelector("[data-act=add-project]").addEventListener("click", () => {
    const name = prompt("Project name:");
    if (name) {
      const p = addProject(name);
      if (p) navigate("project/" + p.id);
    }
  });

  el.querySelector("[data-act=export]").addEventListener("click", () =>
    exportJSON(getState())
  );
  el.querySelector("[data-act=import]").addEventListener("click", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          replaceState(importJSON(reader.result));
          alert("Backup imported.");
        } catch (e) {
          alert("Invalid backup file.");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}
