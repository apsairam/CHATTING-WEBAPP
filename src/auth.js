import { IDENTITIES, PEOPLE, setViewerIdentity } from "./data.js";
import { escapeHTML } from "./ui.js";

/*
 * Simple client-side gate. The credentials are baked into the browser bundle
 * (VITE_SITE_USERNAME / VITE_SITE_PASSWORD), so this is a privacy curtain, not
 * real security. With Firebase configured, the shared database is public and
 * the deployment URL is the real privacy boundary. Keep it unlisted.
 *
 * Defaults:
 *   username: root
 *   password: root
 */
const SITE_USERNAME = String(import.meta.env.VITE_SITE_USERNAME || "root").trim().toLowerCase();
const SITE_PASSWORD = String(import.meta.env.VITE_SITE_PASSWORD || "root");

const AUTH_KEY = "deux-au-lac-auth-v1";
const IDENTITY_KEY = "deux-au-lac-identity-v1";

function readAuth() {
  try {
    return sessionStorage.getItem(AUTH_KEY) === "1";
  } catch {
    return false;
  }
}

function writeAuth(value) {
  try {
    if (value) sessionStorage.setItem(AUTH_KEY, "1");
    else sessionStorage.removeItem(AUTH_KEY);
  } catch {
    // A locked-down browser may refuse storage. The gate still works this visit.
  }
}

function readIdentity() {
  try {
    const id = localStorage.getItem(IDENTITY_KEY);
    return IDENTITIES.some((person) => person.id === id) ? id : null;
  } catch {
    return null;
  }
}

function writeIdentity(id) {
  try {
    localStorage.setItem(IDENTITY_KEY, id);
  } catch {
    // Ignore. The choice lasts for this visit.
  }
}

function announce(name, detail = {}) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function initAuth({ onChange } = {}) {
  const gate = document.getElementById("gate");
  const card = gate?.querySelector(".gate__card");
  const form = document.getElementById("gateForm");
  const userInput = document.getElementById("gateUser");
  const passInput = document.getElementById("gatePass");
  const errorEl = document.getElementById("gateError");
  const who = document.getElementById("gateWho");
  const choices = document.getElementById("gateChoices");
  const intro = document.getElementById("gateIntro");
  const closeBtn = document.getElementById("gateClose");
  const lockBtn = document.getElementById("gateLock");
  const identityBtn = document.getElementById("identityBtn");
  const identityAvatar = document.getElementById("identityAvatar");
  const identityLabel = document.getElementById("identityLabel");

  let closeTimer = null;
  let isOpen = false;

  if (!gate || !form || !who || !choices) {
    return { currentIdentity: PEOPLE.viewer.id, openChooser: () => {} };
  }

  const savedIdentity = readIdentity();
  if (savedIdentity) setViewerIdentity(savedIdentity);

  function paintIdentityButton() {
    if (identityAvatar) identityAvatar.textContent = PEOPLE.viewer.initial;
    if (identityLabel) identityLabel.textContent = PEOPLE.viewer.name;
    if (identityBtn) {
      identityBtn.title = `Walking as ${PEOPLE.viewer.name}. Change who you are.`;
      identityBtn.setAttribute("aria-label", `Walking as ${PEOPLE.viewer.name}. Change who you are.`);
    }
    document.body.dataset.viewer = PEOPLE.viewer.id;
  }

  function paintChoices() {
    choices.innerHTML = IDENTITIES.map(
      (person) => `
        <button
          class="identity-card ${person.id === PEOPLE.viewer.id ? "is-current" : ""}"
          type="button"
          data-identity="${person.id}"
          aria-pressed="${person.id === PEOPLE.viewer.id}"
        >
          <span class="identity-card__avatar identity-card__avatar--${person.id}" aria-hidden="true">${escapeHTML(
            person.initial
          )}</span>
          <span class="identity-card__copy">
            <strong>${escapeHTML(person.name)}</strong>
            <small>${escapeHTML(person.place)} · ${escapeHTML(person.note)}</small>
          </span>
          <span class="identity-card__check" aria-hidden="true">✓</span>
        </button>
      `
    ).join("");
  }

  function openGate() {
    clearTimeout(closeTimer);
    gate.hidden = false;
    gate.classList.remove("is-closing");
    document.documentElement.classList.add("gate-open");
    isOpen = true;
    announce("deux:gate-open");
  }

  function hideGate() {
    if (!isOpen) {
      gate.hidden = true;
      document.documentElement.classList.remove("gate-open");
      return;
    }
    isOpen = false;
    gate.classList.add("is-closing");
    document.documentElement.classList.remove("gate-open");
    announce("deux:gate-close");
    clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      gate.hidden = true;
      gate.classList.remove("is-closing");
    }, 360);
  }

  function showLogin() {
    openGate();
    gate.dataset.mode = "login";
    form.hidden = false;
    who.hidden = true;
    closeBtn.hidden = true;
    lockBtn.hidden = true;
    intro.textContent = "A quiet lake between two shores. The map opens with the words we agreed on.";
    errorEl.textContent = "";
    window.requestAnimationFrame(() => userInput?.focus({ preventScroll: true }));
  }

  function showWho() {
    openGate();
    gate.dataset.mode = "who";
    paintChoices();
    form.hidden = true;
    who.hidden = false;
    closeBtn.hidden = !readAuth();
    lockBtn.hidden = !readAuth();
    intro.textContent = readAuth()
      ? "Tell the lake who is walking today. You can change this later from the top of the map."
      : "The map is unlocked. Who are you?";
    window.requestAnimationFrame(() => {
      choices.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  function choose(id, reason = "choose") {
    const person = IDENTITIES.find((item) => item.id === id);
    if (!person) return;
    setViewerIdentity(id);
    writeIdentity(id);
    paintIdentityButton();
    hideGate();
    onChange?.(id, { reason });
  }

  function switchToOther() {
    if (!readAuth()) {
      showLogin();
      return;
    }
    const other = IDENTITIES.find((person) => person.id !== PEOPLE.viewer.id);
    if (other) choose(other.id, "other-side");
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const username = userInput?.value.trim().toLowerCase() || "";
    const password = passInput?.value || "";
    if (username === SITE_USERNAME && password === SITE_PASSWORD) {
      writeAuth(true);
      errorEl.textContent = "";
      form.reset();
      showWho();
      return;
    }
    errorEl.textContent = "That isn't the word. Try again.";
    card?.classList.remove("is-shaking");
    void card?.offsetWidth;
    card?.classList.add("is-shaking");
    passInput?.select();
  });

  choices.addEventListener("click", (event) => {
    const button = event.target.closest("[data-identity]");
    if (button) choose(button.dataset.identity);
  });

  closeBtn?.addEventListener("click", () => {
    if (readAuth()) hideGate();
  });

  lockBtn?.addEventListener("click", () => {
    writeAuth(false);
    showLogin();
  });

  identityBtn?.addEventListener("click", () => {
    if (readAuth()) showWho();
    else showLogin();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen && readAuth()) {
      hideGate();
      return;
    }
    if (event.key !== "Tab" || !isOpen || !card) return;
    const focusable = [
      ...card.querySelectorAll(
        'a[href], button:not([disabled]):not([hidden]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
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

  paintIdentityButton();

  if (readAuth() && savedIdentity) {
    gate.hidden = true;
    document.documentElement.classList.remove("gate-open");
    isOpen = false;
  } else if (readAuth()) {
    showWho();
  } else {
    showLogin();
  }

  return {
    get currentIdentity() {
      return PEOPLE.viewer.id;
    },
    openChooser: showWho,
    switchToOther,
  };
}
