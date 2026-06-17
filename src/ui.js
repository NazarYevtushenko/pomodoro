// Ephemeral (non-persisted) UI state shared across views.
const listeners = new Set();

const ui = {
  selectedTaskId: null, // task open in the detail panel
  showCompleted: true, // task list: show completed section
  statsRange: "Daily", // stats focus-time chart range
  statsMonth: null, // Date object for goal calendar (null = current)
};

export function getUI() {
  return ui;
}

export function setUI(patch) {
  Object.assign(ui, patch);
  listeners.forEach((fn) => fn(ui));
}

export function onUI(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
