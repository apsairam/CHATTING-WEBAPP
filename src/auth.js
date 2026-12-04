import { IDENTITIES, PEOPLE, setViewerIdentity } from "./data.js";
import {
  isAllowedFirebaseUser,
  isFirebaseEnabled,
  onFirebaseUser,
  signInToFirebase,
  signOutOfFirebase,
} from "./firebase.js";
import { escapeHTML } from "./ui.js";

/*
 * Two ways through the gate:
 *
 * - Firebase configured: real Email/Password sign-in. The database rules only
 *   accept the UIDs listed in VITE_ALLOWED_UIDS, so the password protects the
 *   data itself rather than just hiding the map.
 * - No Firebase: the original local preview gate. Credentials live in the
 *   bundle, so this is only for a private device, never a public URL.
 *
 * Local preview credentials:
 *   username: root
 *   password: root
 */
const USERNAME = "root";
const PASSWORD = "root";

const AUTH_KEY = "deux-au-lac-auth-v1";
const IDENTITY_KEY = "deux-au-lac-identity-v1";

const AUTH_ERRORS = {
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/invalid-credential": "That email and password don't match.",
  "auth/invalid-login-credentials": "That email and password don't match.",
  "auth/wrong-password": "That email and password don't match.",
  "auth/user-not-found": "That email and password don't match.",
  "auth/missing-password": "Enter the password for this lake.",
  "auth/too-many-requests": "Too many tries. Wait a minute, then try again.",
  "auth/network-request-failed": "The lake couldn't reach Firebase. Check the connection and try again.",
  "auth/operation-not-allowed": "Email/password sign-in isn't turned on in Firebase yet.",
  "auth/user-disabled": "That account has been disabled.",
  "auth/api-key-not-valid": "This lake's Firebase key isn't valid. Check the environment variables.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "This lake's Firebase key isn't valid. Check the environment variables.",
  "auth/invalid-api-key": "This lake's Firebase key isn't valid. Check the environment variables.",
  "auth/configuration-not-found": "Firebase Authentication isn't configured for this project yet.",
  "auth/not-configured": "Firebase didn't start on this device. Check the environment variables and reload.",
  "lake/not-on-list": "That account isn't on the list for this lake.",
};

function authErrorText(error) {
  return AUTH_ERRORS[error?.code] || "The lake couldn't open just now. Please try again.";
}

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
  const userLabel = document.getElementById("gateUserLabel");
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
  const submitBtn = form?.querySelector('button[type="submit"]');

  let closeTimer = null;
  let isOpen = false;
  let firebaseUser = null;
  let signingIn = false;
  let firstAuthCheck = isFirebaseEnabled;

  if (!gate || !form || !who || !choices) {
    return { currentIdentity: PEOPLE.viewer.id, openChooser: () => {} };
  }

  const savedIdentity = readIdentity();
  if (savedIdentity) setViewerIdentity(savedIdentity);

  function isUnlocked() {
    return isFirebaseEnabled ? isAllowedFirebaseUser(firebaseUser) : readAuth();
  }

  function configureFields() {
    if (isFirebaseEnabled) {
      if (userLabel) userLabel.textContent = "Email";
      if (userInput) {
        userInput.type = "email";
        userInput.name = "email";
        userInput.autocomplete = "email";
        userInput.inputMode = "email";
      }
      return;
    }
    if (userLabel) userLabel.textContent = "Username";
    if (userInput) {
      userInput.type = "text";
      userInput.name = "username";
      userInput.autocomplete = "username";
      userInput.inputMode = "text";
    }
  }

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

  function showLogin(message = "") {
    openGate();
    gate.dataset.mode = "login";
    form.hidden = false;
    who.hidden = true;
    closeBtn.hidden = true;
    lockBtn.hidden = true;
    intro.textContent = isFirebaseEnabled
      ? "A quiet lake between two shores. Sign in with the private account made for this lake."
      : "A quiet lake between two shores. The map opens with the words we agreed on.";
    errorEl.textContent = message;
    window.requestAnimationFrame(() => userInput?.focus({ preventScroll: true }));
  }

  function showWho() {
    openGate();
    gate.dataset.mode = "who";
    paintChoices();
    form.hidden = true;
    who.hidden = false;
    const unlocked = isUnlocked();
    closeBtn.hidden = !unlocked;
    lockBtn.hidden = !unlocked;
    intro.textContent = unlocked
      ? "Tell the lake who is walking today. You can change this later from the top of the map."
      : "The map is unlocked. Who are you?";
    window.requestAnimationFrame(() => {
      choices.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  function choose(id, reason = "choose") {
    if (!isUnlocked()) {
      showLogin();
      return;
    }
    const person = IDENTITIES.find((item) => item.id === id);
    if (!person) return;
    setViewerIdentity(id);
    writeIdentity(id);
    paintIdentityButton();
    hideGate();
    onChange?.(id, { reason });
  }

  function switchToOther() {
    if (!isUnlocked()) {
      showLogin();
      return;
    }
    const other = IDENTITIES.find((person) => person.id !== PEOPLE.viewer.id);
    if (other) choose(other.id, "other-side");
  }

  function showAuthError(error) {
    errorEl.textContent = authErrorText(error);
    card?.classList.remove("is-shaking");
    void card?.offsetWidth;
    card?.classList.add("is-shaking");
    passInput?.select();
  }

  configureFields();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (signingIn) return;
    errorEl.textContent = "";

    if (isFirebaseEnabled) {
      const email = userInput?.value.trim() || "";
      const password = passInput?.value || "";
      if (!email || !password) {
        errorEl.textContent = "Enter the email and password for this lake.";
        return;
      }

      signingIn = true;
      if (submitBtn) submitBtn.disabled = true;
      form.setAttribute("aria-busy", "true");
      try {
        const credential = await signInToFirebase(email, password);
        if (!isAllowedFirebaseUser(credential.user)) {
          const error = new Error("This account is not on the lake's list.");
          error.code = "lake/not-on-list";
          await signOutOfFirebase();
          firebaseUser = null;
          throw error;
        }
        firebaseUser = credential.user;
        form.reset();
        showWho();
      } catch (error) {
        showAuthError(error);
      } finally {
        signingIn = false;
        if (submitBtn) submitBtn.disabled = false;
        form.removeAttribute("aria-busy");
      }
      return;
    }

    const username = userInput?.value.trim().toLowerCase() || "";
    const password = passInput?.value.trim().toLowerCase() || "";
    if (username === USERNAME && password === PASSWORD) {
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
    if (isUnlocked()) hideGate();
  });

  lockBtn?.addEventListener("click", async () => {
    writeAuth(false);
    if (isFirebaseEnabled) {
      await signOutOfFirebase();
      firebaseUser = null;
    }
    showLogin();
  });

  identityBtn?.addEventListener("click", () => {
    if (isUnlocked()) showWho();
    else showLogin();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen && isUnlocked()) {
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

  if (isFirebaseEnabled) {
    /*
     * The gate stays in front of the lake while Firebase restores a session.
     * Only an allowlisted UID opens the map; anyone else is signed back out.
     */
    showLogin();
    onFirebaseUser((user) => {
      firebaseUser = user;
      const isFirst = firstAuthCheck;
      firstAuthCheck = false;

      if (user && !isAllowedFirebaseUser(user)) {
        void signOutOfFirebase();
        firebaseUser = null;
        if (!signingIn) {
          showLogin("That account isn't on the list for this lake.");
        }
        return;
      }

      if (user) {
        if (isFirst && !signingIn) {
          if (savedIdentity) hideGate();
          else showWho();
        }
        return;
      }

      if (!isFirst && !signingIn) showLogin();
    });
  } else if (readAuth() && savedIdentity) {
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
