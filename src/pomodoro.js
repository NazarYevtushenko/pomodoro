// Pomodoro timer engine: focus/break cycles, driven by wall-clock deltas so it
// stays accurate even when the tab is throttled.
import { getState, addSession } from "./store.js";

const listeners = new Set();

const timer = {
  phase: "focus", // focus | short | long
  running: false,
  taskId: null,
  totalSec: 25 * 60,
  remaining: 25 * 60,
  endAt: 0, // wall-clock ms when current phase ends (while running)
  startedAt: 0, // when current focus phase started (for session record)
  cycle: 0, // completed focus sessions toward the long break
};

let loop = null;

function settings() {
  return getState().settings;
}

function phaseDuration(phase) {
  const s = settings();
  if (phase === "short") return s.shortBreak * 60;
  if (phase === "long") return s.longBreak * 60;
  return s.pomodoroLength * 60;
}

export function subscribeTimer(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn(getTimer()));
}

export function getTimer() {
  return {
    phase: timer.phase,
    running: timer.running,
    taskId: timer.taskId,
    totalSec: timer.totalSec,
    remaining: Math.max(0, Math.round(timer.remaining)),
    progress: 1 - Math.max(0, timer.remaining) / timer.totalSec,
    cycle: timer.cycle,
  };
}

function startLoop() {
  if (loop) return;
  loop = setInterval(() => {
    if (!timer.running) return;
    timer.remaining = (timer.endAt - Date.now()) / 1000;
    if (timer.remaining <= 0) {
      timer.remaining = 0;
      complete();
    }
    notify();
  }, 250);
}

function setPhase(phase, autoStart) {
  timer.phase = phase;
  timer.totalSec = phaseDuration(phase);
  timer.remaining = timer.totalSec;
  timer.running = false;
  if (autoStart) resume();
  notify();
}

function complete() {
  const s = settings();
  playAlarm();

  if (timer.phase === "focus") {
    // Record the finished focus session against the active task.
    addSession({
      taskId: timer.taskId,
      startedAt: timer.startedAt,
      duration: timer.totalSec,
      type: "focus",
    });
    timer.cycle += 1;

    if (s.disableBreak) {
      setPhase("focus", s.autoStartNext);
    } else {
      const isLong = timer.cycle % s.longBreakAfter === 0;
      setPhase(isLong ? "long" : "short", s.autoStartBreak);
    }
  } else {
    // break finished -> back to focus
    setPhase("focus", s.autoStartNext);
  }
}

// ---- Public controls ----

export function startFocus(taskId = null) {
  timer.taskId = taskId;
  timer.phase = "focus";
  timer.totalSec = phaseDuration("focus");
  timer.remaining = timer.totalSec;
  resume();
  startLoop();
}

export function setTask(taskId) {
  timer.taskId = taskId;
  notify();
}

export function resume() {
  if (timer.remaining <= 0) timer.remaining = timer.totalSec;
  timer.running = true;
  timer.endAt = Date.now() + timer.remaining * 1000;
  if (timer.phase === "focus" && !timer.startedAt) timer.startedAt = Date.now();
  startLoop();
  notify();
}

export function pause() {
  if (!timer.running) return;
  timer.remaining = (timer.endAt - Date.now()) / 1000;
  timer.running = false;
  notify();
}

export function toggle() {
  if (timer.running) pause();
  else {
    if (timer.phase === "focus" && !timer.startedAt) timer.startedAt = Date.now();
    resume();
  }
}

export function stop() {
  timer.running = false;
  timer.startedAt = 0;
  timer.remaining = phaseDuration(timer.phase);
  timer.totalSec = timer.remaining;
  notify();
}

export function skip() {
  // Jump to the next phase without recording the current one.
  const s = settings();
  if (timer.phase === "focus") {
    timer.cycle += 1;
    if (s.disableBreak) setPhase("focus", false);
    else setPhase(timer.cycle % s.longBreakAfter === 0 ? "long" : "short", false);
  } else {
    setPhase("focus", false);
  }
  timer.startedAt = 0;
}

// Re-read durations after a settings change (only when idle on a fresh phase).
export function syncDurations() {
  if (!timer.running && timer.remaining === timer.totalSec) {
    timer.totalSec = phaseDuration(timer.phase);
    timer.remaining = timer.totalSec;
    notify();
  }
}

// ---- Audio ----

const ALARM_SOUNDS = {
  // Short data-URI beep fallback so it works without external files.
  bell: "assets/sounds/alarm.mp3",
};

function playAlarm() {
  const audio = document.getElementById("alarm-audio");
  if (!audio) return;
  const src = ALARM_SOUNDS[settings().alarmSound] || ALARM_SOUNDS.bell;
  audio.src = src;
  audio.play().catch(() => beep());
}

// WebAudio fallback if no sound file is present.
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch (e) {
    /* no audio available */
  }
}
