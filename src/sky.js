/**
 * A slow living sky.
 *
 * The lake painting keeps its shape, but the light over it follows the
 * selected shore's clock (Sophie in Manila, Sairam in Kolkata). Colours are
 * interpolated between a handful of moments (deep night, dawn, morning, noon,
 * afternoon, golden hour, dusk), then applied as two blended layers:
 *
 *   .world__sky    — a colour grade that recolours the painted sky
 *   .world__light  — a multiply layer that darkens the lake after sunset
 *
 * Updating once a minute is plenty: the change is meant to be noticed only if
 * you stay a while.
 */

import { PEOPLE } from "./data.js";
import { paintMoon } from "./moon.js";

const STOPS = [
  {
    hour: 0,
    id: "night",
    top: "#101a30",
    mid: "#1e2c47",
    horizon: "#3d4a63",
    glow: "#8ea6c4",
    light: "#0d1730",
    skyOpacity: 0.92,
    lightOpacity: 0.58,
    starOpacity: 0.88,
    sunOpacity: 0.14,
    moonOpacity: 1,
    birdOpacity: 0.12,
    landmarkBrightness: 0.72,
  },
  {
    hour: 4.5,
    id: "night",
    top: "#142039",
    mid: "#243651",
    horizon: "#47546d",
    glow: "#9db1cc",
    light: "#101c34",
    skyOpacity: 0.9,
    lightOpacity: 0.52,
    starOpacity: 0.76,
    sunOpacity: 0.16,
    moonOpacity: 0.85,
    birdOpacity: 0.08,
    landmarkBrightness: 0.76,
  },
  {
    hour: 6,
    id: "dawn",
    top: "#4d5a7a",
    mid: "#9c7586",
    horizon: "#e3ab8b",
    glow: "#ffc88e",
    light: "#503a45",
    skyOpacity: 0.76,
    lightOpacity: 0.16,
    starOpacity: 0.1,
    sunOpacity: 0.65,
    moonOpacity: 0,
    birdOpacity: 0.45,
    landmarkBrightness: 0.88,
  },
  {
    hour: 7.5,
    id: "morning",
    top: "#7e9ebc",
    mid: "#bccfd8",
    horizon: "#e9e7d3",
    glow: "#ffe6b0",
    light: "#fff4e2",
    skyOpacity: 0.64,
    lightOpacity: 0.05,
    starOpacity: 0,
    sunOpacity: 0.82,
    moonOpacity: 0,
    birdOpacity: 0.9,
    landmarkBrightness: 0.98,
  },
  {
    hour: 12,
    id: "day",
    top: "#6fa3c9",
    mid: "#accbdc",
    horizon: "#e5ece5",
    glow: "#fff6d2",
    light: "#fffaf0",
    skyOpacity: 0.58,
    lightOpacity: 0.02,
    starOpacity: 0,
    sunOpacity: 0.9,
    moonOpacity: 0,
    birdOpacity: 0.9,
    landmarkBrightness: 1,
  },
  {
    hour: 16,
    id: "afternoon",
    top: "#82a2bd",
    mid: "#c8cbb9",
    horizon: "#efd8ab",
    glow: "#ffdd9a",
    light: "#fff0d2",
    skyOpacity: 0.62,
    lightOpacity: 0.05,
    starOpacity: 0,
    sunOpacity: 0.86,
    moonOpacity: 0,
    birdOpacity: 0.85,
    landmarkBrightness: 0.98,
  },
  {
    hour: 18.5,
    id: "golden",
    top: "#6d7a9e",
    mid: "#cd9587",
    horizon: "#ffc08b",
    glow: "#ffb26a",
    light: "#8a5f4a",
    skyOpacity: 0.76,
    lightOpacity: 0.16,
    starOpacity: 0.04,
    sunOpacity: 0.95,
    moonOpacity: 0.08,
    birdOpacity: 0.7,
    landmarkBrightness: 0.94,
  },
  {
    hour: 20,
    id: "dusk",
    top: "#3b4569",
    mid: "#7b5773",
    horizon: "#c07773",
    glow: "#ff986b",
    light: "#3a2b41",
    skyOpacity: 0.86,
    lightOpacity: 0.36,
    starOpacity: 0.3,
    sunOpacity: 0.4,
    moonOpacity: 0.55,
    birdOpacity: 0.4,
    landmarkBrightness: 0.82,
  },
  {
    hour: 21.5,
    id: "night",
    top: "#18243e",
    mid: "#273650",
    horizon: "#4a5670",
    glow: "#9fb4d6",
    light: "#16233d",
    skyOpacity: 0.91,
    lightOpacity: 0.54,
    starOpacity: 0.84,
    sunOpacity: 0.18,
    moonOpacity: 0.95,
    birdOpacity: 0.14,
    landmarkBrightness: 0.74,
  },
  {
    hour: 24,
    id: "night",
    top: "#101a30",
    mid: "#1e2c47",
    horizon: "#3d4a63",
    glow: "#8ea6c4",
    light: "#0d1730",
    skyOpacity: 0.92,
    lightOpacity: 0.58,
    starOpacity: 0.88,
    sunOpacity: 0.14,
    moonOpacity: 1,
    birdOpacity: 0.12,
    landmarkBrightness: 0.72,
  },
];

const root = document.documentElement;

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
  };
}

function mixColor(a, b, t) {
  const from = hexToRgb(a);
  const to = hexToRgb(b);
  const channel = (key) => Math.round(from[key] + (to[key] - from[key]) * t);
  return `rgb(${channel("r")}, ${channel("g")}, ${channel("b")})`;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function previewHour() {
  const value = new URLSearchParams(window.location.search).get("hour");
  if (value === null || value === "") return null;
  const hour = Number(value);
  if (!Number.isFinite(hour)) return null;
  return ((hour % 24) + 24) % 24;
}

function skyAt(hour) {
  let index = STOPS.length - 2;
  for (let i = 0; i < STOPS.length - 1; i += 1) {
    if (hour >= STOPS[i].hour && hour <= STOPS[i + 1].hour) {
      index = i;
      break;
    }
  }
  const from = STOPS[index];
  const to = STOPS[index + 1];
  const span = to.hour - from.hour || 1;
  const t = Math.min(1, Math.max(0, (hour - from.hour) / span));

  return {
    id: t < 0.5 ? from.id : to.id,
    top: mixColor(from.top, to.top, t),
    mid: mixColor(from.mid, to.mid, t),
    horizon: mixColor(from.horizon, to.horizon, t),
    glow: mixColor(from.glow, to.glow, t),
    light: mixColor(from.light, to.light, t),
    skyOpacity: mix(from.skyOpacity, to.skyOpacity, t).toFixed(3),
    lightOpacity: mix(from.lightOpacity, to.lightOpacity, t).toFixed(3),
    starOpacity: mix(from.starOpacity, to.starOpacity, t).toFixed(3),
    sunOpacity: mix(from.sunOpacity, to.sunOpacity, t).toFixed(3),
    moonOpacity: mix(from.moonOpacity, to.moonOpacity, t).toFixed(3),
    birdOpacity: mix(from.birdOpacity, to.birdOpacity, t).toFixed(3),
    landmarkBrightness: mix(from.landmarkBrightness, to.landmarkBrightness, t).toFixed(3),
  };
}

/**
 * The hour of the day on the selected shore, not on this computer. That way
 * Sophie's map is dark when it is night in Manila, even if the person looking
 * at it is in another country.
 */
function hourInZone(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
    return hour + minute / 60;
  } catch {
    return date.getHours() + date.getMinutes() / 60;
  }
}

function paintSky() {
  const now = new Date();
  const hour = previewHour() ?? hourInZone(now, PEOPLE.viewer.tz);
  const sky = skyAt(hour);

  root.style.setProperty("--sky-top", sky.top);
  root.style.setProperty("--sky-mid", sky.mid);
  root.style.setProperty("--sky-horizon", sky.horizon);
  root.style.setProperty("--sky-glow", sky.glow);
  root.style.setProperty("--sky-opacity", sky.skyOpacity);
  root.style.setProperty("--scene-light", sky.light);
  root.style.setProperty("--scene-light-opacity", sky.lightOpacity);
  root.style.setProperty("--star-opacity", sky.starOpacity);
  root.style.setProperty("--sun-opacity", sky.sunOpacity);
  root.style.setProperty("--moon-opacity", sky.moonOpacity);
  root.style.setProperty("--bird-opacity", sky.birdOpacity);
  root.style.setProperty("--landmark-brightness", sky.landmarkBrightness);
  root.dataset.sky = sky.id;
  paintMoon();
}

export function refreshSky() {
  paintSky();
}

export function startSky() {
  paintSky();
  // Repaint after the tab wakes up, and once a minute while it is open. The
  // shift is slow enough that the tiny steps are invisible in normal use.
  window.setInterval(paintSky, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) paintSky();
  });
}
