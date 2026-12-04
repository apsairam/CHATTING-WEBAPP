import { IDENTITIES, PEOPLE } from "./data.js";
import { icon } from "./icons.js";
import { chimeSoft, escapeHTML, readStore, writeStore } from "./ui.js";
import { isSyncEnabled, onRemote } from "./sync.js";

/*
 * A small inbox for the lake. It listens to every shared room in the
 * background and keeps a per-device list of things the other shore left
 * behind: chat messages, letters, memories, tic-tac-toe turns, and Truth or
 * Dare draws. Opening a room marks that place as seen.
 */

const STORE_KEY = "deux-au-lac-inbox-v1";

const PATH = {
  chat: "deux-au-lac/chat",
  letters: "deux-au-lac/letters",
  memories: "deux-au-lac/memories/meta",
  ttt: "deux-au-lac/ttt",
  tod: "deux-au-lac/tod",
};

const CATEGORIES = ["chat", "letters", "games", "memories"];

const GROUPS = [
  { category: "chat", placeId: "chat", name: "The Island", icon: "island" },
  { category: "letters", placeId: "letters", name: "The Letter Dock", icon: "letter" },
  { category: "games", placeId: "games", name: "The House", icon: "house" },
  { category: "memories", placeId: "memories", name: "The Grasslands", icon: "grass" },
];

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function emptyState() {
  return {
    seen: { chat: 0, letters: 0, memories: 0, games: 0 },
    items: [],
  };
}

function loadState() {
  const fallback = emptyState();
  const raw = readStore(STORE_KEY, null);
  if (!raw || typeof raw !== "object") return fallback;
  const state = emptyState();
  if (raw.seen && typeof raw.seen === "object") {
    for (const category of CATEGORIES) {
      state.seen[category] = Math.max(0, Number(raw.seen[category]) || 0);
    }
  }
  if (Array.isArray(raw.items)) {
    const cutoff = Date.now() - 1000 * 60 * 60 * 24 * 21;
    state.items = raw.items
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          item.key &&
          CATEGORIES.includes(item.category) &&
          Number(item.at) > cutoff
      )
      .map((item) => ({ ...item, at: Number(item.at) || 0 }))
      .sort((a, b) => b.at - a.at)
      .slice(0, 80);
  }
  return state;
}

let state = loadState();
let activeRoom = null;
let onOpenPlace = null;
let initialized = false;
let isPanelOpen = false;
let panelTimer = 0;
let pulseTimer = 0;
let unsubs = [];

const els = {};

function saveState() {
  writeStore(STORE_KEY, state);
}

function personName(id) {
  return IDENTITIES.find((person) => person.id === id)?.name || PEOPLE.companion.name;
}

function personId(name) {
  return IDENTITIES.find((person) => person.name === name)?.id || "";
}

function clip(value, max = 96) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function timeLabel(at) {
  const date = new Date(Number(at) || Date.now());
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  try {
    return new Intl.DateTimeFormat("en-US", sameDay ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric" }).format(date);
  } catch {
    return "";
  }
}

function boardFinished(board) {
  if (board.every(Boolean)) return true;
  return WIN_LINES.some(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);
}

function schedulePulse() {
  clearTimeout(pulseTimer);
  pulseTimer = window.setTimeout(() => {
    if (!els.toggle || els.root.hidden) return;
    els.toggle.classList.remove("is-new");
    void els.toggle.offsetWidth;
    els.toggle.classList.add("is-new");
    clearTimeout(pulseTimer);
    pulseTimer = window.setTimeout(() => els.toggle.classList.remove("is-new"), 900);
    chimeSoft();
  }, 80);
}

function addNote(note) {
  if (!note?.key || !CATEGORIES.includes(note.category)) return;
  const at = Number(note.at) || 0;
  if (!at || at <= state.seen[note.category]) return;
  if (note.fromId && note.fromId === PEOPLE.viewer.id) return;

  // If the room is open and visible, it is already being read.
  if (activeRoom === note.category && document.visibilityState === "visible") {
    state.seen[note.category] = Math.max(state.seen[note.category], at + 1);
    saveState();
    return;
  }

  const index = state.items.findIndex((item) => item.key === note.key);
  if (index >= 0) {
    if (at <= state.items[index].at) return;
    state.items[index] = { ...state.items[index], ...note, at };
  } else {
    state.items.push({ ...note, at });
  }

  state.items.sort((a, b) => b.at - a.at);
  if (state.items.length > 80) state.items = state.items.slice(0, 80);
  saveState();
  render();
  schedulePulse();
}

function markSeen(category) {
  if (!CATEGORIES.includes(category)) return;
  const maxAt = state.items
    .filter((item) => item.category === category)
    .reduce((latest, item) => Math.max(latest, Number(item.at) || 0), 0);
  state.seen[category] = Math.max(state.seen[category], maxAt + 1);
  const before = state.items.length;
  state.items = state.items.filter((item) => item.category !== category);
  saveState();
  if (state.items.length !== before) render();
}

function clearAll() {
  const maxAt = state.items.reduce((latest, item) => Math.max(latest, Number(item.at) || 0), 0);
  for (const category of CATEGORIES) {
    state.seen[category] = Math.max(state.seen[category], maxAt + 1);
  }
  state.items = [];
  saveState();
  render();
  closePanel();
}

function renderList() {
  if (!els.list) return;
  if (!state.items.length) {
    els.list.innerHTML = "";
    return;
  }

  els.list.innerHTML = GROUPS.map((group) => {
    const items = state.items
      .filter((item) => item.category === group.category)
      .sort((a, b) => b.at - a.at);
    if (!items.length) return "";
    const shown = items.slice(0, 5);
    const more = items.length - shown.length;
    return `
      <section class="lake-inbox__group">
        <h3>
          <span class="lake-inbox__group-icon">${icon(group.icon)}</span>
          <span>${escapeHTML(group.name)}</span>
          <small>${items.length}</small>
        </h3>
        ${shown
          .map(
            (item) => `
              <button class="lake-inbox__item" type="button" data-note="${escapeHTML(item.key)}">
                <span class="lake-inbox__dot" aria-hidden="true"></span>
                <span class="lake-inbox__copy">
                  <strong>${escapeHTML(item.title || "Something new")}</strong>
                  ${item.detail ? `<small>${escapeHTML(item.detail)}</small>` : ""}
                </span>
                <span class="lake-inbox__time">${escapeHTML(timeLabel(item.at))}</span>
              </button>
            `
          )
          .join("")}
        ${more ? `<p class="lake-inbox__more">and ${more} more</p>` : ""}
      </section>
    `;
  }).join("");
}

function render() {
  if (!els.root) return;
  const count = state.items.length;
  els.root.hidden = count === 0;
  if (els.badge) {
    els.badge.hidden = count === 0;
    els.badge.textContent = count > 99 ? "99+" : String(count);
  }
  if (els.toggle) {
    els.toggle.setAttribute(
      "aria-label",
      count ? `${count} new ${count === 1 ? "thing" : "things"} on the lake` : "New on the lake"
    );
  }
  if (!count) closePanel();
  renderList();
}

function openPanel() {
  if (!state.items.length || !els.panel) return;
  clearTimeout(panelTimer);
  isPanelOpen = true;
  els.panel.hidden = false;
  els.toggle?.setAttribute("aria-expanded", "true");
  renderList();
  window.requestAnimationFrame(() => els.panel?.classList.add("is-open"));
}

function closePanel() {
  if (!els.panel) return;
  clearTimeout(panelTimer);
  isPanelOpen = false;
  els.panel.classList.remove("is-open");
  els.toggle?.setAttribute("aria-expanded", "false");
  panelTimer = window.setTimeout(() => {
    if (!isPanelOpen && els.panel) els.panel.hidden = true;
  }, 240);
}

function openNote(key) {
  const item = state.items.find((entry) => entry.key === key);
  if (!item) return;
  markSeen(item.category);
  closePanel();
  onOpenPlace?.(item.placeId);
  if (item.tab) {
    window.requestAnimationFrame(() => {
      document.querySelector(`[data-game-tab="${item.tab}"]`)?.click();
    });
  }
}

function handleChat(raw) {
  const remote = raw && typeof raw === "object" ? raw : {};
  for (const [id, value] of Object.entries(remote)) {
    if (!value || typeof value !== "object") continue;
    const at = Number(value.at) || Number(value.updatedAt) || 0;
    const fromId = value.fromId || "";
    if (!at || !fromId || fromId === PEOPLE.viewer.id) continue;
    const type = value.type || "text";
    let detail = value.text || "sent a message";
    if (type === "image") detail = "sent a photo";
    else if (type === "audio") detail = "sent a voice note";
    else if (type === "sticker") detail = value.text ? `“${value.text}”` : "sent a sticker";
    addNote({
      key: `chat:${id}`,
      category: "chat",
      placeId: "chat",
      fromId,
      at,
      title: `New message from ${personName(fromId)}`,
      detail: clip(detail),
    });
  }
}

function handleLetters(raw) {
  const remote = raw && typeof raw === "object" ? raw : {};
  for (const [id, value] of Object.entries(remote)) {
    if (!value || typeof value !== "object") continue;
    const at = Number(value.at) || Number(value.updatedAt) || 0;
    const fromId = value.fromId || personId(value.from);
    if (!at || !fromId || fromId === PEOPLE.viewer.id) continue;
    addNote({
      key: `letter:${id}`,
      category: "letters",
      placeId: "letters",
      fromId,
      at,
      title: `A letter from ${value.from || personName(fromId)}`,
      detail: value.when ? `Open ${value.when}` : "Waiting on the dock",
    });
  }
}

function handleMemories(raw) {
  const remote = raw && typeof raw === "object" ? raw : {};
  for (const [id, value] of Object.entries(remote)) {
    if (!value || typeof value !== "object") continue;
    // photoAt stays fixed when only a heart changes, so hearts do not notify.
    const at = Number(value.photoAt) || Number(value.updatedAt) || 0;
    const fromId = value.byId || personId(value.by);
    if (!at || !fromId || fromId === PEOPLE.viewer.id) continue;
    addNote({
      key: `memory:${id}`,
      category: "memories",
      placeId: "memories",
      fromId,
      at,
      title: `${value.by || personName(fromId)} kept a memory`,
      detail: value.title || "A new polaroid in the grass",
    });
  }
}

function handleTtt(raw) {
  if (!raw || typeof raw !== "object" || raw.mode !== "p2p") return;
  const at = Number(raw.updatedAt) || 0;
  const fromId = raw.updatedBy || "";
  const board = Array.isArray(raw.board) ? raw.board : [];
  if (!at || !fromId || fromId === PEOPLE.viewer.id || board.length !== 9) return;
  const myMark = PEOPLE.viewer.id === "sophie" ? "X" : "O";
  if (raw.currentTurn !== myMark || boardFinished(board)) return;
  addNote({
    key: "ttt",
    category: "games",
    placeId: "games",
    tab: "ttt",
    fromId,
    at,
    title: "Your turn at tic-tac-toe",
    detail: `${personName(fromId)} made a move.`,
  });
}

function handleTod(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.text !== "string" || !raw.text) return;
  const at = Number(raw.at) || Number(raw.updatedAt) || 0;
  const fromId = raw.byId || personId(raw.by);
  if (!at || !fromId || fromId === PEOPLE.viewer.id) return;
  addNote({
    key: "tod",
    category: "games",
    placeId: "games",
    tab: "tod",
    fromId,
    at,
    title: `${raw.by || personName(fromId)} drew a ${raw.kind === "dare" ? "dare" : "truth"}`,
    detail: clip(raw.text, 110),
  });
}

function subscribe() {
  if (!isSyncEnabled()) return;
  unsubs.push(onRemote(PATH.chat, handleChat));
  unsubs.push(onRemote(PATH.letters, handleLetters));
  unsubs.push(onRemote(PATH.memories, handleMemories));
  unsubs.push(onRemote(PATH.ttt, handleTtt));
  unsubs.push(onRemote(PATH.tod, handleTod));
}

function bindEvents() {
  els.toggle?.addEventListener("click", () => {
    if (isPanelOpen) closePanel();
    else openPanel();
  });
  els.close?.addEventListener("click", closePanel);
  els.clear?.addEventListener("click", clearAll);
  els.list?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-note]");
    if (button) openNote(button.dataset.note);
  });
  document.addEventListener("click", (event) => {
    if (!isPanelOpen || !els.root) return;
    if (!els.root.contains(event.target)) closePanel();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isPanelOpen) closePanel();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && activeRoom && CATEGORIES.includes(activeRoom)) {
      markSeen(activeRoom);
    }
  });
}

export function initInbox(options = {}) {
  if (initialized) return api;
  initialized = true;
  onOpenPlace = options.onOpenPlace;

  els.root = document.getElementById("lakeInbox");
  els.panel = document.getElementById("lakeInboxPanel");
  els.toggle = document.getElementById("lakeInboxToggle");
  els.icon = document.getElementById("lakeInboxIcon");
  els.badge = document.getElementById("lakeInboxBadge");
  els.list = document.getElementById("lakeInboxList");
  els.close = document.getElementById("lakeInboxClose");
  els.clear = document.getElementById("lakeInboxClear");

  if (!els.root || !els.panel || !els.toggle) return api;

  if (els.icon) els.icon.innerHTML = icon("message");
  bindEvents();
  subscribe();
  render();

  return api;
}

function setActiveRoom(roomId) {
  const next = CATEGORIES.includes(roomId) ? roomId : null;
  activeRoom = next;
  if (next) markSeen(next);
}

function notifyIdentityChange() {
  const before = state.items.length;
  state.items = state.items.filter((item) => !item.fromId || item.fromId !== PEOPLE.viewer.id);
  if (state.items.length !== before) {
    saveState();
    render();
  }
}

const api = {
  setActiveRoom,
  notifyIdentityChange,
  clearAll,
};
