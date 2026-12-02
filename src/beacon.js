import { IDENTITIES, PEOPLE } from "./data.js";
import { readStore, writeStore, toast } from "./ui.js";

/*
 * The lighthouse is a tiny shared signal. It lives in localStorage so two
 * tabs on the same browser can see each other. For two different phones,
 * connect this module to Firebase or Supabase — see HOSTING.md.
 */
const KEY = "deux-au-lac-beacon-v1";
const RETURN_KEY = "deux-au-lac-beacon-return-v1";
const RETURN_WINDOW_MS = 10_000;

function emptyLights() {
  return Object.fromEntries(IDENTITIES.map((person) => [person.id, false]));
}

function normalize(raw) {
  const lights = emptyLights();
  if (raw && typeof raw === "object" && raw.lights && typeof raw.lights === "object") {
    for (const person of IDENTITIES) lights[person.id] = Boolean(raw.lights[person.id]);
  }
  return { lights };
}

let state = normalize(readStore(KEY, null));
const subscribers = new Set();

function modeFor(lights) {
  const count = IDENTITIES.reduce((total, person) => total + (lights[person.id] ? 1 : 0), 0);
  if (count >= 2) return "both";
  if (count === 1) return "one";
  return "off";
}

export function getBeaconState() {
  const lights = { ...state.lights };
  const count = IDENTITIES.reduce((total, person) => total + (lights[person.id] ? 1 : 0), 0);
  return {
    lights,
    count,
    mode: modeFor(lights),
    mine: Boolean(lights[PEOPLE.viewer.id]),
    viewer: PEOPLE.viewer,
    companion: PEOPLE.companion,
  };
}

function paintMap(beacon) {
  const mapBeacon = document.getElementById("mapBeacon");
  if (mapBeacon) mapBeacon.dataset.beacon = beacon.mode;
  document.querySelectorAll(".marker--calls").forEach((marker) => {
    marker.classList.toggle("is-beacon-lit", beacon.mode !== "off");
    marker.classList.toggle("is-beacon-red", beacon.mode === "both");
  });
}

function emit() {
  const beacon = getBeaconState();
  paintMap(beacon);
  subscribers.forEach((fn) => {
    try {
      fn(beacon);
    } catch (error) {
      console.warn("Beacon listener failed", error);
    }
  });
  return beacon;
}

export function refreshBeacon() {
  return emit();
}

export function toggleMyLight() {
  const id = PEOPLE.viewer.id;
  state.lights[id] = !state.lights[id];
  const saved = writeStore(KEY, state);
  if (!saved) {
    state.lights[id] = !state.lights[id];
    toast("The lamp couldn't be saved in this browser. Check your storage settings.");
    return getBeaconState();
  }
  return emit();
}

export function subscribeBeacon(fn) {
  subscribers.add(fn);
  fn(getBeaconState());
  return () => subscribers.delete(fn);
}

/**
 * A light is a sign that someone is here. When the page is closed, that
 * person's light goes out. A quick reload is treated as still being here, so
 * the light is restored if the same tab comes back within a few seconds.
 */
let closeHandled = false;

function rememberForReload() {
  try {
    sessionStorage.setItem(
      RETURN_KEY,
      JSON.stringify({ id: PEOPLE.viewer.id, at: Date.now() })
    );
  } catch {
    // Storage may be blocked. The light still goes out.
  }
}

function douseForClose() {
  if (closeHandled) return;
  closeHandled = true;
  const id = PEOPLE.viewer.id;
  if (!state.lights[id]) return;
  rememberForReload();
  state.lights[id] = false;
  writeStore(KEY, state);
  emit();
}

export function restoreBeaconAfterReload({ force = false } = {}) {
  let saved = null;
  try {
    const raw = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    return;
  }
  if (!saved || saved.id !== PEOPLE.viewer.id) return;
  if (!force && Date.now() - Number(saved.at || 0) > RETURN_WINDOW_MS) return;
  if (state.lights[saved.id]) return;
  state.lights[saved.id] = true;
  if (!writeStore(KEY, state)) return;
  emit();
}

window.addEventListener("pagehide", douseForClose);
window.addEventListener("beforeunload", douseForClose);
window.addEventListener("pageshow", (event) => {
  closeHandled = false;
  if (event.persisted) restoreBeaconAfterReload({ force: true });
});

window.addEventListener("storage", (event) => {
  if (event.key !== KEY) return;
  state = normalize(readStore(KEY, null));
  emit();
});

// Paint the map landmark as soon as the module loads.
emit();
