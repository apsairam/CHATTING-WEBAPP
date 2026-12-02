import { asset } from "./assets.js";

let soundEnabled = false;
let audioContext = null;
let toastTimer = null;

export const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function escapeHTML(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    // Private mode or storage full. The UI still works for this session.
    console.warn(`Could not save ${key}`, error);
    return false;
  }
}

export function uid() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function toast(message, duration = 3200) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), duration);
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
  if (soundEnabled) ensureAudio();
}

export function isSoundEnabled() {
  return soundEnabled;
}

function ensureAudio() {
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioContext = new AudioCtx();
  }
  if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  return audioContext;
}

function tone(freq, start, duration, gain = 0.045, type = "sine") {
  if (!soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const t = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

export function chimeSoft() {
  tone(523.25, 0, 1.1, 0.035);
  tone(783.99, 0.09, 1.3, 0.025);
}

export function chimeBell() {
  tone(392, 0, 2.2, 0.05, "triangle");
  tone(587.33, 0.02, 2.4, 0.035, "sine");
  tone(784, 0.05, 2.1, 0.02, "sine");
  tone(196, 0.1, 2.8, 0.03, "sine");
}

export function playPop() {
  if (!soundEnabled) return;
  const audio = new Audio(asset("pop.mp3"));
  audio.volume = 0.22;
  audio.play().catch(() => {});
}

export function formatInZone(timeZone, date = new Date()) {
  try {
    const time = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
    const hour = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hour: "numeric",
        hour12: false,
      }).format(date)
    ) % 24;
    return { time, hour };
  } catch {
    return { time: date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), hour: date.getHours() };
  }
}

function offsetMinutes(timeZone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "longOffset",
      hour: "2-digit",
    }).formatToParts(date);
    const name = parts.find((p) => p.type === "timeZoneName")?.value || "GMT";
    const match = name.match(/GMT([+-])(\d{2}):?(\d{2})?/);
    if (!match) return 0;
    const sign = match[1] === "-" ? -1 : 1;
    return sign * (Number(match[2]) * 60 + Number(match[3] || 0));
  } catch {
    return 0;
  }
}

export function timeDifferenceLabel(theirZone, yourZone) {
  const diff = offsetMinutes(theirZone) - offsetMinutes(yourZone);
  if (diff === 0) return "the same time as you";
  const abs = Math.abs(diff);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  const amount = `${hours ? `${hours}h` : ""}${minutes ? ` ${minutes}m` : ""}`.trim();
  return diff > 0 ? `${amount} ahead of you` : `${amount} behind you`;
}

export function sleepLabel(hour) {
  if (hour >= 23 || hour < 6) return "probably asleep";
  if (hour < 8) return "just waking up";
  if (hour >= 18 && hour < 23) return "evening there";
  return "awake";
}

export function currentClock() {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}
