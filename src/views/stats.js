// Statistics page: summary cards, pomodoro records, focus-time chart,
// project distribution and a focus-goal calendar. Charts use plain <canvas>.
import { getState, getProject } from "../store.js";
import { getUI, setUI } from "../ui.js";
import { navigate } from "../router.js";
import {
  formatMinutes,
  isSameDay,
  isThisWeek,
  startOfWeek,
  startOfDay,
  addDays,
  MONTH_NAMES,
} from "../utils.js";

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function focusSessions() {
  return getState().sessions.filter((s) => s.type === "focus");
}

function summarize() {
  const sessions = focusSessions();
  const tasks = getState().tasks;
  const mins = (arr) => arr.reduce((s, x) => s + x.duration, 0) / 60;

  return {
    totalFocus: mins(sessions),
    weekFocus: mins(sessions.filter((s) => isThisWeek(s.startedAt))),
    todayFocus: mins(sessions.filter((s) => isSameDay(s.startedAt, new Date()))),
    totalDone: tasks.filter((t) => t.completed).length,
    weekDone: tasks.filter((t) => t.completed && isThisWeek(t.completedAt)).length,
    todayDone: tasks.filter((t) => t.completed && isSameDay(t.completedAt, new Date()))
      .length,
  };
}

export function renderStats(el) {
  const ui = getUI();
  const s = summarize();
  const range = ui.statsRange || "Daily";

  const card = (label, value, blue) => `
    <div class="stat-card">
      <div class="sc-label ${blue ? "blue" : ""}">${label}</div>
      <div class="sc-value ${blue ? "blue" : "accent"}">${value}</div>
    </div>`;

  const rangeTabs = ["Daily", "Weekly", "Monthly", "Yearly"]
    .map(
      (r) =>
        `<button class="range-tab ${r === range ? "on" : ""}" data-range="${r}">${r}</button>`
    )
    .join("");

  el.innerHTML = `
    <div class="list-header">
      <h1 class="view-title">Statistics</h1>
      <button class="pill-btn" data-act="back">← Tasks</button>
    </div>

    <div class="stat-cards">
      ${card("Total Focus Time", fmtH(s.totalFocus))}
      ${card("Focus Time of This Week", formatMinutes(s.weekFocus))}
      ${card("Focus Time of Today", formatMinutes(s.todayFocus))}
      ${card("Total Completed Tasks", s.totalDone, true)}
      ${card("Tasks Completed This Week", s.weekDone, true)}
      ${card("Tasks Completed Today", s.todayDone, true)}
    </div>

    <div class="stat-grid">
      <div class="panel">
        <div class="panel-title">Pomodoro Records</div>
        <canvas data-chart="records" height="320"></canvas>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div class="panel-title">Focus Time</div>
          <div class="range-tabs">${rangeTabs}</div>
        </div>
        <canvas data-chart="focus" height="260"></canvas>
      </div>

      <div class="panel">
        <div class="panel-title">Project Time Distribution</div>
        <div data-dist></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div class="panel-title">Focus Time Goal</div>
          <span class="goal-badge">Goal: ${getState().settings.dailyGoalHours}H</span>
        </div>
        <div data-calendar></div>
      </div>
    </div>
  `;

  el.querySelector("[data-act=back]").addEventListener("click", () => navigate("today"));
  el.querySelectorAll("[data-range]").forEach((b) =>
    b.addEventListener("click", () => setUI({ statsRange: b.dataset.range }))
  );

  // draw after layout so canvas has a width
  requestAnimationFrame(() => {
    drawRecords(el.querySelector('[data-chart="records"]'));
    drawFocusChart(el.querySelector('[data-chart="focus"]'), range);
    renderDistribution(el.querySelector("[data-dist]"));
    renderCalendar(el.querySelector("[data-calendar]"));
  });
}

function fmtH(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}h ${m}m`;
}

// ---- Pomodoro records: days (rows) x hours (cols) scatter ----
function drawRecords(cv) {
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const w = (cv.width = cv.clientWidth || 600);
  const h = cv.height;
  ctx.clearRect(0, 0, w, h);

  const days = 14;
  const padL = 50;
  const padT = 24;
  const padB = 10;
  const cols = 24;
  const colW = (w - padL - 10) / cols;
  const rowH = (h - padT - padB) / days;

  const dim = cssVar("--text-faint");
  const grid = cssVar("--border");
  const accent = cssVar("--accent");

  ctx.font = "11px " + cssVar("--font");
  ctx.fillStyle = dim;
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;

  // hour axis
  for (let hcol = 0; hcol <= cols; hcol += 2) {
    const x = padL + hcol * colW;
    ctx.fillText(String(hcol).padStart(2, "0"), x - 6, padT - 8);
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, h - padB);
    ctx.globalAlpha = 0.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // day rows (today at top)
  for (let r = 0; r < days; r++) {
    const date = addDays(startOfDay(), -r);
    const y = padT + r * rowH;
    const label =
      r === 0 ? "Today" : r === 1 ? "Yest." : `${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`;
    ctx.fillStyle = dim;
    ctx.fillText(label, 4, y + rowH / 2 + 3);
  }

  // plot sessions
  ctx.fillStyle = accent;
  focusSessions().forEach((sess) => {
    const d = new Date(sess.startedAt);
    const diff = Math.round((startOfDay().getTime() - startOfDay(d).getTime()) / 86400000);
    if (diff < 0 || diff >= days) return;
    const hour = d.getHours() + d.getMinutes() / 60;
    const x = padL + hour * colW;
    const y = padT + diff * rowH + rowH / 2;
    ctx.fillRect(x - 2, y - 5, 5, 10);
  });
}

// ---- Focus time bars ----
function drawFocusChart(cv, range) {
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const w = (cv.width = cv.clientWidth || 400);
  const h = cv.height;
  ctx.clearRect(0, 0, w, h);

  const buckets = buildBuckets(range);
  const max = Math.max(1, ...buckets.map((b) => b.value));

  const padL = 36;
  const padB = 26;
  const padT = 14;
  const n = buckets.length;
  const gap = 10;
  const bw = (w - padL - 10) / n - gap;

  const accent = cssVar("--accent");
  const dim = cssVar("--text-faint");
  ctx.font = "11px " + cssVar("--font");

  buckets.forEach((b, i) => {
    const x = padL + i * ((w - padL - 10) / n) + gap / 2;
    const bh = ((h - padT - padB) * b.value) / max;
    const y = h - padB - bh;
    ctx.fillStyle = accent;
    roundRect(ctx, x, y, bw, bh, 4);
    ctx.fillStyle = dim;
    ctx.textAlign = "center";
    ctx.fillText(b.label, x + bw / 2, h - 8);
  });

  // y label (max)
  ctx.fillStyle = dim;
  ctx.textAlign = "left";
  ctx.fillText(formatMinutes(max), 2, padT + 8);
}

function buildBuckets(range) {
  const sessions = focusSessions();
  const out = [];
  const sum = (pred) =>
    sessions.filter(pred).reduce((s, x) => s + x.duration, 0) / 60;

  if (range === "Daily") {
    // last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = addDays(startOfDay(), -i);
      out.push({
        label: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][d.getDay()],
        value: sum((s) => isSameDay(s.startedAt, d)),
      });
    }
  } else if (range === "Weekly") {
    for (let i = 5; i >= 0; i--) {
      const start = addDays(startOfWeek(), -7 * i);
      const end = addDays(start, 7);
      out.push({
        label: `W${6 - i}`,
        value: sum(
          (s) =>
            s.startedAt >= start.getTime() && s.startedAt < end.getTime()
        ),
      });
    }
  } else if (range === "Monthly") {
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({
        label: MONTH_NAMES[d.getMonth()],
        value: sum((s) => {
          const x = new Date(s.startedAt);
          return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear();
        }),
      });
    }
  } else {
    const year = new Date().getFullYear();
    for (let y = year - 4; y <= year; y++) {
      out.push({
        label: String(y),
        value: sum((s) => new Date(s.startedAt).getFullYear() === y),
      });
    }
  }
  return out;
}

function renderDistribution(el) {
  if (!el) return;
  const sessions = focusSessions();
  const totals = {};
  sessions.forEach((s) => {
    const pid = s.taskId
      ? getState().tasks.find((t) => t.id === s.taskId)?.projectId
      : "none";
    totals[pid || "none"] = (totals[pid || "none"] || 0) + s.duration / 60;
  });
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map((e) => e[1]));

  if (!entries.length) {
    el.innerHTML = `<div class="no-data">📦<br>No Data</div>`;
    return;
  }

  el.innerHTML = entries
    .map(([pid, mins]) => {
      const p = getProject(pid);
      const name = p ? p.name : "No project";
      const color = p ? p.color : "var(--text-faint)";
      return `
        <div class="dist-row">
          <span class="dist-name">${name}</span>
          <div class="dist-bar-wrap">
            <div class="dist-bar" style="width:${(mins / max) * 100}%;background:${color}"></div>
          </div>
          <span class="dist-val">${formatMinutes(mins)}</span>
        </div>`;
    })
    .join("");
}

function renderCalendar(el) {
  if (!el) return;
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const goalMin = getState().settings.dailyGoalHours * 60;

  const focusByDay = {};
  focusSessions().forEach((s) => {
    const key = startOfDay(new Date(s.startedAt)).getTime();
    focusByDay[key] = (focusByDay[key] || 0) + s.duration / 60;
  });

  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7; // Monday-based
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const heads = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
    .map((d) => `<div class="cal-head">${d}</div>`)
    .join("");

  let cells = "";
  for (let i = 0; i < startPad; i++) cells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = startOfDay(new Date(year, month, d)).getTime();
    const reached = (focusByDay[key] || 0) >= goalMin;
    const today = isSameDay(new Date(year, month, d), now) ? "today" : "";
    cells += `<div class="cal-cell ${reached ? "reached" : ""} ${today}">${d}</div>`;
  }

  el.innerHTML = `
    <div class="cal-month">${MONTH_NAMES[month]} ${year}</div>
    <div class="cal-grid">${heads}${cells}</div>
  `;
}

// ---- canvas helpers ----
function roundRect(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.fill();
}
