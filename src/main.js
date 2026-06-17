// App entry: wires store + router + UI state to the view renderers.
import { getState, subscribe } from "./store.js";
import { parseHash, onRoute } from "./router.js";
import { onUI } from "./ui.js";
import { renderSidebar } from "./views/sidebar.js";
import { renderTaskList } from "./views/taskList.js";
import { renderStats } from "./views/stats.js";
import { renderDetail } from "./views/taskDetail.js";
import { mountFocusOverlay } from "./views/timer.js";
import { mountSettings } from "./views/settings.js";

const els = {
  sidebar: document.getElementById("sidebar"),
  main: document.getElementById("main"),
  detail: document.getElementById("detail"),
};

function applyTheme() {
  const theme = getState().settings.theme || "dark";
  if (theme === "auto") {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  } else {
    document.documentElement.dataset.theme = theme;
  }
}

function renderMain(route) {
  if (route.view === "stats") {
    renderStats(els.main);
  } else {
    renderTaskList(els.main, route);
  }
}

function renderAll() {
  const route = parseHash();
  applyTheme();
  renderSidebar(els.sidebar);
  renderMain(route);
  renderDetail(els.detail);
}

// Re-render on any state, UI, or route change.
subscribe(renderAll);
onUI(renderAll);
onRoute(renderAll);

// Persistent overlays mount once and self-manage their visibility.
mountFocusOverlay();
mountSettings();

renderAll();
