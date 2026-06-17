// Tiny hash router. Routes look like #/today, #/project/<id>, #/stats.
const listeners = new Set();

export function parseHash() {
  const raw = (location.hash || "#/today").replace(/^#\/?/, "");
  const [view, param] = raw.split("/");
  return { view: view || "today", param: param || null };
}

export function navigate(path) {
  if (location.hash === "#/" + path) {
    notify(); // force re-render even if same route
  } else {
    location.hash = "/" + path;
  }
}

function notify() {
  const route = parseHash();
  listeners.forEach((fn) => fn(route));
}

export function onRoute(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

window.addEventListener("hashchange", notify);
