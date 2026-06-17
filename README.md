# Focus Pomodoro

A local-first Pomodoro & task manager — a Focus To-Do style SPA built with plain
HTML, CSS and vanilla JS (ES modules). No framework, no build step, no backend.
All data lives in `localStorage`, with JSON export/import for backup.

## Features

- **Tasks** with smart views: Today, Tomorrow, This Week, Planned, Events, Completed,
  plus custom **Projects**.
- **Task details** panel: pomodoro estimate, due date, project, repeat, subtasks, notes.
- **Pomodoro timer** with a fullscreen focus screen, circular progress, focus/short/long
  break cycles, auto-start options and white-noise selection.
- **Statistics**: focus-time totals, pomodoro records grid, focus-time chart
  (Daily/Weekly/Monthly/Yearly), project distribution and a focus-goal calendar.
- **Settings**: timer durations, breaks, auto-start, daily goal, project management.
- **Themes**: Dark, Light, Forest, Ocean, Sunset, and System (auto) — switch in
  Settings → Appearance.
- **Backup**: export/import all data as JSON (sidebar bottom-right icons).


## Optional assets

Place audio files in `assets/sounds/` (see the README there). The app runs fine
without them — the alarm falls back to a generated beep and white noise stays silent.

## Project structure

```
index.html          app shell
styles/             themes + per-view CSS
src/
  store.js          state + persistence (single source of truth)
  storage.js        localStorage load/save + JSON export/import
  pomodoro.js       timer engine (focus/break cycles)
  router.js         hash router
  ui.js             ephemeral UI state
  taskFilters.js    view filtering + metrics
  utils.js          date/time/format helpers
  views/            sidebar, taskList, taskDetail, timer, stats, settings
```
