import { gsap } from "gsap";
import Lenis from "lenis";
import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/cormorant-garamond/latin-700.css";
import "@fontsource/caveat/latin-400.css";
import "@fontsource/caveat/latin-500.css";
import "@fontsource/caveat/latin-600.css";
import "@fontsource/jost/latin-300.css";
import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/jost/latin-600.css";
import "./styles.css";
import { asset } from "./assets.js";
import { PEOPLE, PLACES } from "./data.js";
import { icon } from "./icons.js";
import { refreshSky, startSky } from "./sky.js";
import { initAuth } from "./auth.js";
import { refreshBeacon, restoreBeaconAfterReload } from "./beacon.js";
import {
  escapeHTML,
  formatInZone,
  sleepLabel,
  timeDifferenceLabel,
  setSoundEnabled,
  isSoundEnabled,
  chimeSoft,
  toast,
  reducedMotion,
} from "./ui.js";
import { buildRoom } from "./rooms.js";
import { initInbox } from "./inbox.js";
import { migrateLegacyMemories, warmMediaCache } from "./media-cache.js";

if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const PLACE_ICONS = {
  shore: "flower",
  letters: "letter",
  chat: "island",
  calls: "lighthouse",
  games: "house",
  memories: "grass",
};

const state = {
  active: -1,
  isRoomOpen: false,
  roomCleanup: null,
  lastTrigger: null,
  worldSize: { w: 0, h: 0 },
  routeLength: 0,
  routeStops: [],
  cameras: [],
  anchors: [],
  maxScroll: 0,
  journey: 0,
  scrollRaf: 0,
  lenis: null,
  clockTimer: null,
  resizeTimer: null,
};

const els = {
  world: document.getElementById("world"),
  worldWrap: document.getElementById("worldWrap"),
  markers: document.getElementById("mapMarkers"),
  legend: document.getElementById("legend"),
  chapters: document.getElementById("chapters"),
  dock: document.getElementById("dock"),
  chapterNo: document.getElementById("chapterNo"),
  chapterName: document.getElementById("chapterName"),
  route: document.getElementById("routeProgress"),
  boat: document.getElementById("boat"),
  room: document.getElementById("room"),
  roomPanel: document.getElementById("roomPanel"),
  roomContent: document.getElementById("roomContent"),
  roomClose: document.getElementById("roomClose"),
  soundBtn: document.getElementById("soundBtn"),
  soundIcon: document.getElementById("soundIcon"),
  soundLabel: document.getElementById("soundLabel"),
  otherSideBtn: document.getElementById("otherSideBtn"),
  otherSideIcon: document.getElementById("otherSideIcon"),
  overviewBtn: document.getElementById("overviewBtn"),
  brandHome: document.getElementById("brandHome"),
  motes: document.getElementById("motes"),
};

// Pull cached photos into memory immediately so the grasslands open without
// a network wait. Legacy localStorage photos are moved into IndexedDB first.
void (async () => {
  await migrateLegacyMemories();
  await warmMediaCache();
})();

const auth = initAuth({ onChange: handleIdentityChange });
restoreBeaconAfterReload();

const inbox = initInbox({
  onOpenPlace: (placeId) => {
    const place = findPlace(placeId);
    if (place?.room) openRoom(place);
  },
});

/* ------------------------------------------------------------------ */
/* Build the map interface                                             */
/* ------------------------------------------------------------------ */

function stickerFor(place) {
  if (!place.sticker) return "";
  return `<img class="card-sticker" src="${asset(`stickers/${place.sticker}.webp`)}" alt="" loading="lazy" draggable="false" />`;
}

function clocksMarkup() {
  return `
    <div class="hero-clocks">
      <div class="hero-clock">
        <span class="hero-clock__top"><span class="clock-dot" data-dot="her"></span><span data-person-name="her">${escapeHTML(
          PEOPLE.her.name
        )}</span> <em data-person-place="her">${escapeHTML(PEOPLE.her.place)}</em></span>
        <strong data-clock="her">—</strong>
        <small data-clock-state="her"></small>
      </div>
      <div class="hero-clock">
        <span class="hero-clock__top"><span class="clock-dot" data-dot="you"></span><span data-person-name="you">${escapeHTML(
          PEOPLE.you.name
        )}</span> <em>your shore</em></span>
        <strong data-clock="you">—</strong>
        <small data-clock-state="you"></small>
      </div>
    </div>
    <p class="hero-diff" data-diff></p>
  `;
}

function renderChapters() {
  els.chapters.innerHTML = PLACES.map((place, index) => {
    const isHero = index === 0;
    const bullets = place.bullets.length
      ? `<ul class="chapter__bullets">${place.bullets
          .map((bullet) => `<li><span></span>${escapeHTML(bullet)}</li>`)
          .join("")}</ul>`
      : "";
    const ctaIcon = place.room ? "arrow-right" : "arrow-down";
    return `
      <section
        class="chapter chapter--${place.side} ${isHero ? "chapter--hero" : ""} ${index === 0 ? "is-active" : ""}"
        data-place="${place.id}"
        aria-labelledby="chapter-title-${place.id}"
      >
        <div class="chapter__inner">
          <article class="chapter__card" ${index === 0 ? "" : 'aria-hidden="true"'}>
            <span class="chapter__roman" aria-hidden="true">${place.chapter}</span>
            ${stickerFor(place)}
            <div class="chapter__top">
              <span class="chapter__kicker">${escapeHTML(place.kicker)}</span>
              <span class="chapter__line"></span>
            </div>
            <h2 id="chapter-title-${place.id}">${escapeHTML(place.title)}</h2>
            <p class="chapter__sub">${escapeHTML(place.subtitle)}</p>
            <p class="chapter__body">${escapeHTML(place.body)}</p>
            ${bullets}
            ${isHero ? clocksMarkup() : ""}
            <div class="chapter__actions">
              <button class="btn" type="button" data-enter="${place.id}">
                <span>${escapeHTML(place.cta)}</span>
                ${icon(ctaIcon)}
              </button>
              <span class="chapter__hint">${isHero ? "Scroll to unfold the map" : `Place ${place.chapter} of VI`}</span>
            </div>
            <p class="chapter__signature" ${isHero ? "data-signature" : ""}>${
              isHero
                ? `A private map for ${escapeHTML(PEOPLE.her.name)} &amp; ${escapeHTML(PEOPLE.you.name)}`
                : "Only the two of you know the way."
            }</p>
          </article>
        </div>
      </section>
    `;
  }).join("");
}

function renderMarkers() {
  els.markers.innerHTML = PLACES.map((place) => {
    const x = (place.marker.x / 1536) * 100;
    const y = (place.marker.y / 1024) * 100;
    // Labels near the right edge of the painting open to the left so they
    // never run off-screen under the map camera.
    const labelLeft = x > 68;
    return `
      <button
        class="marker marker--${place.id} ${labelLeft ? "marker--label-left" : ""} ${place.id === "shore" ? "is-active" : ""}"
        type="button"
        data-place="${place.id}"
        style="left:${x}%;top:${y}%"
        aria-label="Travel to ${escapeHTML(place.name)} — ${escapeHTML(place.mapSub)}"
      >
        <span class="marker__pin">${icon(PLACE_ICONS[place.id])}</span>
        <span class="marker__label">
          <em>${place.chapter}</em>
          <strong>${escapeHTML(place.mapLabel)}</strong>
          <small>${escapeHTML(place.mapSub)}</small>
        </span>
      </button>
    `;
  }).join("");
}

function renderLegend() {
  els.legend.innerHTML = `
    <span class="legend__title">The lake</span>
    <ol>
      ${PLACES.map(
        (place) => `
          <li>
            <button type="button" data-place="${place.id}" class="${place.id === "shore" ? "is-active" : ""}">
              <span class="legend__dot"></span>
              <span class="legend__no">${place.chapter}</span>
              <span class="legend__name">${escapeHTML(place.name)}</span>
            </button>
          </li>
        `
      ).join("")}
    </ol>
    <span class="legend__foot">click a place to travel</span>
  `;
}

function renderDock() {
  els.dock.innerHTML = PLACES.map(
    (place) => `
      <button
        class="dock__item ${place.id === "shore" ? "is-active" : ""}"
        type="button"
        data-place="${place.id}"
        aria-label="${escapeHTML(place.name)} — ${escapeHTML(place.mapSub)}"
      >
        <span class="dock__icon">${icon(PLACE_ICONS[place.id])}</span>
        <span class="dock__label">${escapeHTML(place.dockLabel || place.name.replace("The ", ""))}</span>
      </button>
    `
  ).join("");
}

function renderMotes() {
  const motes = Array.from({ length: 18 }, (_, i) => {
    const x = 5 + Math.random() * 90;
    const y = 10 + Math.random() * 70;
    const dur = 9 + Math.random() * 14;
    const delay = -Math.random() * 15;
    const size = 1 + Math.random() * 2.4;
    return `<i class="mote" style="--x:${x.toFixed(2)}%;--y:${y.toFixed(2)}%;--dur:${dur.toFixed(2)}s;--delay:${delay.toFixed(2)}s;--size:${size.toFixed(2)}px"></i>`;
  }).join("");
  els.motes.innerHTML = motes;
}

renderChapters();
renderMarkers();
renderLegend();
renderDock();
renderMotes();
startSky();

/* ------------------------------------------------------------------ */
/* Live clocks                                                         */
/* ------------------------------------------------------------------ */

function updateClocks() {
  const her = formatInZone(PEOPLE.her.tz);
  const you = formatInZone(PEOPLE.you.tz);
  document.querySelectorAll('[data-clock="her"]').forEach((el) => (el.textContent = her.time));
  document.querySelectorAll('[data-clock="you"]').forEach((el) => (el.textContent = you.time));
  document.querySelectorAll('[data-clock-state="her"]').forEach((el) => {
    el.textContent = `${sleepLabel(her.hour)} · ${PEOPLE.her.place}`;
  });
  document.querySelectorAll('[data-clock-state="you"]').forEach((el) => {
    el.textContent = `${sleepLabel(you.hour)} · your shore`;
  });
  document.querySelectorAll("[data-diff]").forEach((el) => {
    el.textContent = `${PEOPLE.her.name} is ${timeDifferenceLabel(PEOPLE.her.tz, PEOPLE.you.tz)}.`;
  });
  document.querySelectorAll('[data-dot="her"]').forEach((el) => {
    el.classList.toggle("is-asleep", her.hour >= 23 || her.hour < 6);
  });
  document.querySelectorAll('[data-dot="you"]').forEach((el) => {
    el.classList.toggle("is-asleep", you.hour >= 23 || you.hour < 6);
  });
}

function refreshIdentityUI() {
  document.querySelectorAll('[data-person-name="her"]').forEach((el) => {
    el.textContent = PEOPLE.her.name;
  });
  document.querySelectorAll('[data-person-name="you"]').forEach((el) => {
    el.textContent = PEOPLE.you.name;
  });
  document.querySelectorAll('[data-person-place="her"]').forEach((el) => {
    el.textContent = PEOPLE.her.place;
  });
  document.querySelectorAll("[data-signature]").forEach((el) => {
    el.textContent = `A private map for ${PEOPLE.her.name} & ${PEOPLE.you.name}`;
  });
  updateClocks();
}

function handleIdentityChange(id, detail = {}) {
  refreshIdentityUI();
  refreshSky();
  refreshBeacon();
  paintOtherSide();
  inbox.notifyIdentityChange();
  if (detail.reason === "other-side") {
    toast(`Seeing the lake from ${PEOPLE.viewer.name}'s side.`);
  } else {
    toast(`Walking as ${PEOPLE.viewer.name}.`);
  }
}

function paintOtherSide() {
  if (!els.otherSideBtn) return;
  const other = PEOPLE.companion.name;
  els.otherSideBtn.title = `See the lake from ${other}'s side`;
  els.otherSideBtn.setAttribute("aria-label", `See the lake from ${other}'s side`);
}

if (els.otherSideIcon) els.otherSideIcon.innerHTML = icon("other-side");
paintOtherSide();

els.otherSideBtn?.addEventListener("click", () => {
  auth.switchToOther();
});

updateClocks();
state.clockTimer = window.setInterval(updateClocks, 30000);

/* ------------------------------------------------------------------ */
/* World sizing, camera, and route                                     */
/* ------------------------------------------------------------------ */

function sizeWorld() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = vw < 760 ? 1.55 : 1.45;
  let w = vw * margin;
  let h = w / 1.5;
  if (h < vh * margin) {
    h = vh * margin;
    w = h * 1.5;
  }
  state.worldSize = { w, h };
  els.worldWrap.style.width = `${w}px`;
  els.worldWrap.style.height = `${h}px`;
  els.world.style.width = `${w}px`;
  els.world.style.height = `${h}px`;

  if (els.route) {
    state.routeLength = els.route.getTotalLength();
    els.route.style.strokeDasharray = `${state.routeLength}`;
    els.route.style.strokeDashoffset = `${state.routeLength}`;
    if (!state.routeStops.length) state.routeStops = computeRouteStops();
  }

  state.cameras = PLACES.map((place) => cameraFor(place));
}

/**
 * The route path passes through every marker. Find the fraction of the path
 * length at each marker so the gold route and the boat stop exactly where the
 * place is, instead of assuming evenly spaced waypoints.
 */
function computeRouteStops() {
  const total = state.routeLength;
  if (!total) return PLACES.map((_, index) => index / Math.max(1, PLACES.length - 1));
  const steps = 2600;
  const stops = PLACES.map((place) => {
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i <= steps; i += 1) {
      const length = (total * i) / steps;
      const point = els.route.getPointAtLength(length);
      const dx = point.x - place.marker.x;
      const dy = point.y - place.marker.y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = length;
      }
    }
    return best / total;
  });
  stops[0] = 0;
  stops[stops.length - 1] = 1;
  return stops;
}

function cameraFor(place) {
  const { w, h } = state.worldSize;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const mobile = vw < 760;
  const camera = place.camera;
  const scale = mobile ? (place.room ? Math.min(1.28, camera.scale) : 1) : camera.scale;
  const fx = camera.focus.x;
  const fy = camera.focus.y;
  const targetX = (mobile ? 0.5 : camera.target.x) * vw;
  const targetY = (mobile ? (place.room ? 0.34 : 0.46) : camera.target.y) * vh;

  let x = targetX - vw / 2 - (fx - 0.5) * w * scale;
  let y = targetY - vh / 2 - (fy - 0.5) * h * scale;

  const maxX = Math.max(0, (w * scale - vw) / 2);
  const maxY = Math.max(0, (h * scale - vh) / 2);
  x = Math.min(maxX, Math.max(-maxX, x));
  y = Math.min(maxY, Math.max(-maxY, y));

  return { x, y, scale };
}

function buildAnchors() {
  const vh = window.innerHeight;
  const sections = [...document.querySelectorAll(".chapter")];
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
  const anchors = sections.map((section) => {
    const rect = section.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    return Math.min(maxScroll, Math.max(0, top + section.offsetHeight / 2 - vh / 2));
  });
  for (let i = 1; i < anchors.length; i += 1) {
    anchors[i] = Math.max(anchors[i], anchors[i - 1]);
  }
  if (anchors.length) {
    anchors[0] = 0;
    anchors[anchors.length - 1] = maxScroll;
  }
  state.anchors = anchors;
  state.maxScroll = maxScroll;
}

function journeyFromScroll() {
  const anchors = state.anchors;
  if (anchors.length < 2) return 0;
  const y = window.scrollY;
  const last = anchors.length - 1;
  if (y <= anchors[0]) return 0;
  if (y >= anchors[last]) return last;
  let i = 0;
  while (i < last - 1 && y > anchors[i + 1]) i += 1;
  const span = anchors[i + 1] - anchors[i] || 1;
  return i + Math.min(1, Math.max(0, (y - anchors[i]) / span));
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function placeBoatAt(progress) {
  if (!els.route || !state.routeLength) return;
  const clamped = Math.min(1, Math.max(0, progress));
  const length = state.routeLength * clamped;
  const point = els.route.getPointAtLength(length);
  const ahead = els.route.getPointAtLength(Math.min(state.routeLength, length + 4));
  let dx = ahead.x - point.x;
  let dy = ahead.y - point.y;
  if (Math.hypot(dx, dy) < 0.001) {
    dx = 1;
    dy = 0;
  }
  const normalLength = Math.hypot(dx, dy);
  const nx = -dy / normalLength;
  const ny = dx / normalLength;
  const offset = 13;
  const sx = state.worldSize.w / 1536;
  const sy = state.worldSize.h / 1024;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  gsap.set(els.boat, {
    x: (point.x + nx * offset) * sx,
    y: (point.y + ny * offset) * sy,
    rotation: angle * 0.12,
    transformOrigin: "50% 50%",
  });
}

function applyJourney(progress) {
  const last = PLACES.length - 1;
  const p = Math.min(last, Math.max(0, progress));
  const index = Math.min(last - 1, Math.floor(p));
  const t = smoothstep(p - index);
  const a = state.cameras[index];
  const b = state.cameras[index + 1];
  if (a && b) {
    gsap.set(els.world, {
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      scale: lerp(a.scale, b.scale, t),
    });
  }

  const routeA = state.routeStops[index] ?? index / last;
  const routeB = state.routeStops[index + 1] ?? (index + 1) / last;
  const routeProgress = lerp(routeA, routeB, t);
  if (els.route && state.routeLength) {
    els.route.style.strokeDashoffset = `${state.routeLength * (1 - routeProgress)}`;
  }
  placeBoatAt(routeProgress);

  const nearest = Math.round(p);
  if (nearest !== state.active) {
    state.active = nearest;
    setActiveUI(nearest);
  }

  document.documentElement.style.setProperty("--scroll-progress", (p / last).toFixed(4));
  state.journey = p;
}

function setActiveUI(index) {
  const place = PLACES[index];
  document.body.dataset.place = place.id;

  document.querySelectorAll(".chapter").forEach((section, i) => {
    const active = i === index;
    section.classList.toggle("is-active", active);
    section.classList.toggle("is-before", i < index);
    section.classList.toggle("is-after", i > index);
    section.inert = !active;
    const card = section.querySelector(".chapter__card");
    if (card) card.setAttribute("aria-hidden", String(!active));
  });

  document.querySelectorAll(".marker").forEach((marker) => {
    const active = marker.dataset.place === place.id;
    marker.classList.toggle("is-active", active);
  });

  document.querySelectorAll(".legend [data-place]").forEach((button) => {
    const active = button.dataset.place === place.id;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "location" : "false");
  });

  document.querySelectorAll(".dock__item").forEach((button) => {
    const active = button.dataset.place === place.id;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  els.chapterNo.textContent = place.chapter;
  els.chapterName.textContent = place.name;
}

function requestScrollUpdate() {
  if (state.scrollRaf) return;
  state.scrollRaf = window.requestAnimationFrame(() => {
    state.scrollRaf = 0;
    if (state.isRoomOpen) return;
    applyJourney(journeyFromScroll());
  });
}

function travelTo(index) {
  const section = document.querySelectorAll(".chapter")[index];
  if (!section) return;
  buildAnchors();
  const target = state.anchors[index] ?? 0;
  if (state.lenis) {
    state.lenis.scrollTo(target, {
      duration: reducedMotion ? 0 : 1.35,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
  } else {
    window.scrollTo({ top: target, behavior: reducedMotion ? "auto" : "smooth" });
  }
  if (!reducedMotion) chimeSoft();
}

/* ------------------------------------------------------------------ */
/* Scroll behavior                                                     */
/* ------------------------------------------------------------------ */

let lenis = null;
if (!reducedMotion) {
  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    smoothTouch: false,
    touchMultiplier: 1.35,
    wheelMultiplier: 0.9,
  });
  state.lenis = lenis;
  lenis.on("scroll", requestScrollUpdate);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  if (document.documentElement.classList.contains("gate-open")) lenis.stop();
}
window.addEventListener("scroll", requestScrollUpdate, { passive: true });

window.addEventListener("deux:gate-open", () => {
  state.lenis?.stop();
});

window.addEventListener("deux:gate-close", () => {
  state.lenis?.start();
  window.requestAnimationFrame(() => {
    buildAnchors();
    applyJourney(journeyFromScroll());
  });
});

/* ------------------------------------------------------------------ */
/* Rooms                                                               */
/* ------------------------------------------------------------------ */

function openRoom(place) {
  if (!place?.room) return;
  state.lastTrigger = document.activeElement;
  const room = buildRoom(place);
  els.roomContent.innerHTML = room.html;
  els.roomContent.scrollTop = 0;
  state.roomCleanup = room.mount?.(els.roomContent) || null;
  els.room.hidden = false;
  document.body.classList.add("room-open");
  requestAnimationFrame(() => {
    els.room.classList.add("is-open");
    els.roomClose.focus();
  });
  state.isRoomOpen = true;
  inbox.setActiveRoom(place.id);
  lenis?.stop();
  chimeSoft();
}

function closeRoom() {
  if (!state.isRoomOpen) return;
  state.isRoomOpen = false;
  inbox.setActiveRoom(null);
  els.room.classList.remove("is-open");
  document.body.classList.remove("room-open");
  if (!document.documentElement.classList.contains("gate-open")) lenis?.start();
  state.roomCleanup?.();
  state.roomCleanup = null;
  window.setTimeout(() => {
    els.room.hidden = true;
    els.roomContent.innerHTML = "";
  }, 300);
  if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
    state.lastTrigger.focus({ preventScroll: true });
  }
  requestScrollUpdate();
}

els.roomClose.addEventListener("click", closeRoom);
els.room.querySelector("[data-close-room]").addEventListener("click", closeRoom);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.isRoomOpen) closeRoom();
});

els.room.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || !state.isRoomOpen) return;
  const focusable = [
    ...els.roomPanel.querySelectorAll(
      'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
    ),
  ].filter((el) => el.offsetParent !== null && !el.hidden);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

/* ------------------------------------------------------------------ */
/* Clicks                                                              */
/* ------------------------------------------------------------------ */

function findPlace(id) {
  return PLACES.find((place) => place.id === id);
}

function onNavClick(event) {
  const trigger = event.target.closest("[data-place]");
  if (!trigger) return;
  const place = findPlace(trigger.dataset.place);
  if (!place) return;
  const index = PLACES.indexOf(place);
  if (index === state.active && place.room) {
    openRoom(place);
  } else {
    travelTo(index);
  }
}

els.markers.addEventListener("click", onNavClick);
els.legend.addEventListener("click", onNavClick);
els.dock.addEventListener("click", onNavClick);

els.chapters.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-enter]");
  if (!trigger) return;
  const place = findPlace(trigger.dataset.enter);
  if (!place) return;
  if (place.room) {
    openRoom(place);
  } else {
    travelTo(1);
  }
});

els.overviewBtn.addEventListener("click", () => travelTo(0));
els.brandHome.addEventListener("click", (event) => {
  event.preventDefault();
  travelTo(0);
});

/* ------------------------------------------------------------------ */
/* Sound                                                               */
/* ------------------------------------------------------------------ */

function paintSound() {
  const on = isSoundEnabled();
  els.soundIcon.innerHTML = icon(on ? "sound-on" : "sound-off");
  els.soundLabel.textContent = on ? "Sound on" : "Sound off";
  els.soundBtn.setAttribute("aria-pressed", String(on));
  els.soundBtn.title = on ? "Turn sound off" : "Turn sound on";
}

try {
  const savedSound = localStorage.getItem("deux-au-lac-sound-v1");
  if (savedSound === "true") setSoundEnabled(true);
} catch {
  // Ignore storage restrictions.
}
paintSound();

els.soundBtn.addEventListener("click", () => {
  const next = !isSoundEnabled();
  setSoundEnabled(next);
  try {
    localStorage.setItem("deux-au-lac-sound-v1", String(next));
  } catch {
    // Ignore.
  }
  paintSound();
  if (next) {
    chimeSoft();
    toast("Sound on. A little chime when the map moves.");
  } else {
    toast("Sound off. The lake is quiet again.");
  }
});

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function boot() {
  window.scrollTo(0, 0);
  sizeWorld();
  buildAnchors();
  refreshIdentityUI();
  applyJourney(0);
  requestScrollUpdate();
}

window.addEventListener("resize", () => {
  clearTimeout(state.resizeTimer);
  state.resizeTimer = window.setTimeout(() => {
    sizeWorld();
    buildAnchors();
    applyJourney(journeyFromScroll());
  }, 160);
});

window.addEventListener("load", () => {
  buildAnchors();
  requestScrollUpdate();
});

document.fonts?.ready.then(() => {
  buildAnchors();
  requestScrollUpdate();
});

boot();
