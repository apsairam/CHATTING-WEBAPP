import {
  IDENTITIES,
  PEOPLE,
  SEED_MESSAGES,
  PROMPTS,
  SEED_MEMORIES,
  OPEN_WHEN,
  WELCOME_LETTER,
} from "./data.js";
import { asset } from "./assets.js";
import { icon } from "./icons.js";
import { subscribeBeacon, toggleMyLight } from "./beacon.js";
import {
  escapeHTML,
  readStore,
  writeStore,
  uid,
  toast,
  playPop,
  chimeBell,
  formatInZone,
  sleepLabel,
  timeDifferenceLabel,
} from "./ui.js";

const STORE = {
  chat: "deux-au-lac-chat-v1",
  memories: "deux-au-lac-memories-v1",
  letters: "deux-au-lac-letters-v1",
  callRoom: "deux-au-lac-call-room-v1",
  sound: "deux-au-lac-sound-v1",
};

const STICKER_FILES = new Set([
  "rose",
  "letter",
  "heart",
  "moon",
  "coffee",
  "wine",
  "toast",
  "palette",
  "dove",
  "bouquet",
  "candle",
  "croissant",
]);

function stickerMarkup(name, className = "sticker") {
  if (STICKER_FILES.has(name)) {
    return `<img class="${className}" src="${asset(`stickers/${name}.webp`)}" alt="" loading="lazy" draggable="false" />`;
  }
  return `<span class="${className} ${className}--icon">${icon("flower")}</span>`;
}

function roomHeader(place, badge = "this device") {
  return `
    <header class="room-head">
      <div class="room-head__row">
        <span class="room-kicker">${escapeHTML(place.kicker)}</span>
        <span class="chip">${badge}</span>
      </div>
      <h2 id="roomTitle">${escapeHTML(place.title)}</h2>
      <p>${escapeHTML(place.subtitle)}</p>
    </header>
  `;
}

export function buildRoom(place) {
  switch (place.room) {
    case "chat":
      return chatRoom(place);
    case "games":
      return gamesRoom(place);
    case "memories":
      return memoriesRoom(place);
    case "letters":
      return lettersRoom(place);
    case "calls":
      return callsRoom(place);
    default:
      return {
        html: `<div class="room-body"><p>There is nothing to step into here yet.</p></div>`,
        mount: () => () => {},
      };
  }
}

/* ------------------------------------------------------------------ */
/* Chat                                                                */
/* ------------------------------------------------------------------ */

function chatRoom(place) {
  const html = `
    <div class="room-shell room-shell--chat">
      ${roomHeader(place)}
      <div class="room-body">
        <div class="chat">
          <div class="chat-meta">
            <span class="status-dot"></span>
            <span id="chatStatus">${escapeHTML(PEOPLE.her.name)} · checking the water</span>
            <span class="chat-meta__sep">·</span>
            <span class="chat-meta__note">messages stay in this browser until sync is connected</span>
          </div>
          <div class="chat-log" id="chatLog" role="log" aria-live="polite" aria-label="Messages with ${escapeHTML(
            PEOPLE.her.name
          )}"></div>
          <form class="chat-form" id="chatForm">
            <div class="chat-tools">
              <button type="button" class="round-btn" id="chatPhotoBtn" aria-label="Attach a photo" title="Attach a photo">
                ${icon("camera")}
              </button>
              <button type="button" class="round-btn" id="chatMicBtn" aria-label="Record a voice note" title="Record a voice note">
                ${icon("mic")}
              </button>
            </div>
            <input
              class="chat-input"
              id="chatInput"
              type="text"
              placeholder="Leave something soft…"
              autocomplete="off"
              maxlength="1000"
            />
            <button class="chat-send" type="submit" aria-label="Send message" title="Send">
              ${icon("send")}
            </button>
            <input type="file" id="chatPhotoInput" accept="image/*" hidden />
          </form>
          <p class="room-footnote">For now these messages stay on this device. The shared two-person version comes with the sync backend.</p>
        </div>
      </div>
    </div>
  `;

  function mount(root) {
    const log = root.querySelector("#chatLog");
    const form = root.querySelector("#chatForm");
    const input = root.querySelector("#chatInput");
    const status = root.querySelector("#chatStatus");
    const photoBtn = root.querySelector("#chatPhotoBtn");
    const photoInput = root.querySelector("#chatPhotoInput");
    const micBtn = root.querySelector("#chatMicBtn");

    let messages = readStore(STORE.chat, null);
    if (!Array.isArray(messages) || !messages.length) {
      messages = SEED_MESSAGES.map((m) => ({ ...m, id: uid() }));
    }

    const objectUrls = new Set();
    let recorder = null;
    let chunks = [];
    let recording = false;
    let stream = null;

    const updateStatus = () => {
      const { time, hour } = formatInZone(PEOPLE.her.tz);
      status.textContent = `${PEOPLE.her.name} · ${time} · ${sleepLabel(hour)}`;
    };
    updateStatus();
    const statusTimer = window.setInterval(updateStatus, 30000);

    function messageHTML(message, index) {
      const mine = message.from === "you";
      const who = mine ? PEOPLE.you : PEOPLE.her;
      const previous = messages[index - 1];
      const showName = !previous || previous.from !== message.from;
      let content = "";
      if (message.type === "sticker") {
        content = `<div class="chat-sticker-wrap">${stickerMarkup(
          (message.src || "").split("/").pop()?.replace(".webp", "") || "rose",
          "chat-sticker"
        )}${message.text ? `<span>${escapeHTML(message.text)}</span>` : ""}</div>`;
      } else if (message.type === "image") {
        content = `<img class="chat-photo" src="${escapeHTML(message.src)}" alt="A photo shared on the island" loading="lazy" />`;
      } else if (message.type === "audio") {
        content = `<audio class="chat-audio" controls preload="metadata" src="${escapeHTML(message.src)}"></audio>`;
      } else {
        content = `<span class="chat-text">${escapeHTML(message.text)}</span>`;
      }
      return `
        <div class="chat-row ${mine ? "chat-row--mine" : "chat-row--theirs"}">
          <span class="chat-avatar" aria-hidden="true">${who.initial}</span>
          <div class="chat-bubble-wrap">
            ${showName ? `<span class="chat-name">${escapeHTML(who.name)}</span>` : ""}
            <div class="chat-bubble">${content}</div>
            <span class="chat-time">${escapeHTML(message.time || "")}</span>
          </div>
        </div>
      `;
    }

    function render() {
      log.innerHTML = messages.map(messageHTML).join("");
      requestAnimationFrame(() => {
        log.scrollTop = log.scrollHeight;
      });
    }

    function persist() {
      const safe = messages
        .filter((m) => m.type !== "image" && m.type !== "audio")
        .slice(-80)
        .map((m) => ({ ...m, id: m.id || uid() }));
      writeStore(STORE.chat, safe);
    }

    function addMessage(message) {
      messages.push({ ...message, id: message.id || uid() });
      persist();
      render();
      playPop();
    }

    function stopRecording() {
      if (recorder && recorder.state !== "inactive") recorder.stop();
    }

    function cleanup() {
      clearInterval(statusTimer);
      stopRecording();
      if (stream) stream.getTracks().forEach((track) => track.stop());
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.clear();
    }

    render();

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) {
        input.focus();
        return;
      }
      addMessage({
        from: "you",
        type: "text",
        text,
        time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date()),
      });
      input.value = "";
      input.focus();
    });

    photoBtn.addEventListener("click", () => photoInput.click());

    photoInput.addEventListener("change", () => {
      const file = photoInput.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast("That file isn't a photo.");
        return;
      }
      const url = URL.createObjectURL(file);
      objectUrls.add(url);
      addMessage({
        from: "you",
        type: "image",
        src: url,
        time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date()),
      });
      photoInput.value = "";
    });

    micBtn.addEventListener("click", async () => {
      if (recording) {
        stopRecording();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        toast("Voice notes aren't supported in this browser.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = [];
        const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "";
        recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        recorder.addEventListener("dataavailable", (event) => {
          if (event.data.size) chunks.push(event.data);
        });
        recorder.addEventListener("stop", () => {
          recording = false;
          micBtn.classList.remove("is-recording");
          micBtn.innerHTML = icon("mic");
          micBtn.setAttribute("aria-label", "Record a voice note");
          if (chunks.length) {
            const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
            const url = URL.createObjectURL(blob);
            objectUrls.add(url);
            addMessage({
              from: "you",
              type: "audio",
              src: url,
              time: new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date()),
            });
          }
          if (stream) stream.getTracks().forEach((track) => track.stop());
          stream = null;
        });
        recorder.start();
        recording = true;
        micBtn.classList.add("is-recording");
        micBtn.innerHTML = icon("pause");
        micBtn.setAttribute("aria-label", "Stop recording");
      } catch {
        toast("The lake can't hear you — microphone permission was blocked.");
        if (stream) stream.getTracks().forEach((track) => track.stop());
        stream = null;
        recording = false;
      }
    });

    return cleanup;
  }

  return { html, mount };
}

/* ------------------------------------------------------------------ */
/* Games                                                               */
/* ------------------------------------------------------------------ */

function gamesRoom(place) {
  const html = `
    <div class="room-shell">
      ${roomHeader(place)}
      <div class="room-body">
        <div class="game-tabs" role="tablist" aria-label="Games">
          <button class="game-tab is-active" type="button" role="tab" aria-selected="true" data-game-tab="ttt">${icon("dice")} Tic-tac-toe</button>
          <button class="game-tab" type="button" role="tab" aria-selected="false" data-game-tab="tod">${icon("spark")} Truth or Dare</button>
        </div>

        <section class="game-view" data-game-view="ttt" aria-label="Tic-tac-toe">
          <div class="ttt-head">
            <div>
              <span class="eyebrow">The house board</span>
              <h3 id="tttTitle">You <span class="vs">vs.</span> <span id="tttOpponent">the lake</span></h3>
            </div>
            <div class="ttt-mode" id="tttMode">
              <button class="ttt-mode__btn is-active" type="button" data-mode="ai" aria-pressed="true">vs. the lake</button>
              <button class="ttt-mode__btn" type="button" data-mode="p2p" aria-pressed="false">vs. companion</button>
            </div>
          </div>
          <div class="ttt-board" id="tttBoard" role="grid" aria-label="Tic-tac-toe board">
            ${Array.from({ length: 9 })
              .map(
                (_, i) =>
                  `<button class="ttt-cell" type="button" role="gridcell" data-cell="${i}" aria-label="Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}"></button>`
              )
              .join("")}
          </div>
          <div class="ttt-foot">
            <p id="tttStatus" aria-live="polite">Your turn. You're X.</p>
            <button class="text-btn" id="tttReset" type="button">${icon("arrow-right")} New round</button>
          </div>
        </section>

        <section class="game-view" data-game-view="tod" aria-label="Truth or Dare" hidden>
          <div class="tod-layout">
            <button class="tod-card" id="todCard" type="button" aria-label="Draw a Truth or Dare card">
              <span class="tod-card__inner">
                <span class="tod-face tod-front">
                  <span class="tod-front__rings"></span>
                  <span class="tod-front__seal">${icon("compass")}</span>
                  <span class="tod-front__title">Truth<br><em>or</em><br>Dare</span>
                  <span class="tod-front__hint">tap the card</span>
                </span>
                <span class="tod-face tod-back">
                  <span class="tod-back__kind" id="todKind">Truth</span>
                  <span class="tod-back__text" id="todText" aria-live="polite">What's a small thing I do that makes your day better?</span>
                  <span class="tod-back__by">from the lake</span>
                </span>
              </span>
            </button>
            <div class="tod-copy">
              <span class="eyebrow">Vérité ou Ose</span>
              <h3>Draw a little trouble.</h3>
              <p>Truths for the quiet moments. Dares for the brave ones. Everything can be answered in a voice note later.</p>
              <button class="btn btn--ink" id="todDraw" type="button">Draw a card ${icon("arrow-right")}</button>
              <span class="hand-note">No scores. No losing. Just the two of you.</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  function mount(root) {
    const tabs = [...root.querySelectorAll("[data-game-tab]")];
    const views = [...root.querySelectorAll("[data-game-view]")];
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const name = tab.dataset.gameTab;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        views.forEach((view) => {
          view.hidden = view.dataset.gameView !== name;
        });
      });
    });

    /* ---- tic tac toe ---- */
    const boardEl = root.querySelector("#tttBoard");
    const cells = [...root.querySelectorAll(".ttt-cell")];
    const statusEl = root.querySelector("#tttStatus");
    const resetEl = root.querySelector("#tttReset");
    const modeBtns = [...root.querySelectorAll(".ttt-mode__btn")];
    const titleEl = root.querySelector("#tttOpponent");
    const p2pBtn = root.querySelector('.ttt-mode__btn[data-mode="p2p"]');
    const wins = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];

    // Storage keys
    const TTT_KEY = "deux-au-lac-ttt-v1";
    const TTT_MODE_KEY = "deux-au-lac-ttt-mode-v1";

    // Game state
    let board = Array(9).fill("");
    let currentTurn = "X"; // X always starts
    let mode = "ai"; // "ai" or "p2p"
    let locked = false;
    let aiTimer = null;
    let syncTimer = null;
    let myMark = "X"; // In P2P, X = Sophie, O = Sairam (alphabetical by id)

    // Read initial mode from localStorage (persisted across sessions)
    try {
      const savedMode = localStorage.getItem(TTT_MODE_KEY);
      if (savedMode === "p2p" || savedMode === "ai") mode = savedMode;
    } catch {}

    // Determine my mark in P2P: Sophie is X, Sairam is O
    function updateMyMark() {
      myMark = PEOPLE.viewer.id === "sophie" ? "X" : "O";
    }

    function winningLine(state) {
      for (const line of wins) {
        const [a, b, c] = line;
        if (state[a] && state[a] === state[b] && state[a] === state[c]) return line;
      }
      return null;
    }

    function drawBoard() {
      cells.forEach((cell, i) => {
        const value = board[i];
        cell.textContent = value;
        cell.classList.toggle("is-x", value === "X");
        cell.classList.toggle("is-o", value === "O");
        cell.disabled = Boolean(value) || locked;
        cell.setAttribute("aria-label", `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}${value ? `, ${value}` : ", empty"}`);
      });
    }

    function setStatus(text) {
      statusEl.textContent = text;
    }

    function myTurn() {
      return currentTurn === myMark;
    }

    function finishIfDone() {
      const line = winningLine(board);
      if (line) {
        line.forEach((i) => cells[i].classList.add("is-win"));
        const winner = board[line[0]];
        const isMe = winner === myMark;
        if (mode === "ai") {
          setStatus(isMe ? "You win. The lake is impressed." : "The lake wins this one.");
        } else {
          const winnerName = winner === "X" ? "Sophie" : "Sairam";
          setStatus(`${winnerName} wins! ${isMe ? "🎉" : "👏"}`);
        }
        locked = true;
        drawBoard();
        return true;
      }
      if (board.every(Boolean)) {
        setStatus("A draw. The water is very calm about it.");
        locked = true;
        drawBoard();
        return true;
      }
      return false;
    }

    function chooseAiMove() {
      const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      for (const mark of ["O", "X"]) {
        for (const i of empty) {
          const copy = [...board];
          copy[i] = mark;
          if (winningLine(copy)) return i;
        }
      }
      if (!board[4]) return 4;
      const corners = [0, 2, 6, 8].filter((i) => !board[i]);
      if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
      return empty[Math.floor(Math.random() * empty.length)];
    }

    function saveState() {
      try {
        localStorage.setItem(TTT_KEY, JSON.stringify({ board, currentTurn, updatedBy: PEOPLE.viewer.id, at: Date.now() }));
      } catch {}
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(TTT_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          if (data.board && Array.isArray(data.board) && data.currentTurn) {
            board = data.board;
            currentTurn = data.currentTurn;
            return true;
          }
        }
      } catch {}
      return false;
    }

    function resetBoard() {
      clearTimeout(aiTimer);
      clearTimeout(syncTimer);
      board = Array(9).fill("");
      currentTurn = "X";
      locked = false;
      saveState();
      drawBoard();
      updateStatus();
    }

    function updateStatus() {
      if (mode === "ai") {
        const isMyTurn = currentTurn === "X";
        setStatus(isMyTurn ? "Your turn. You're X." : "The lake is thinking…");
      } else {
        const isMyTurn = myTurn();
        const turnName = currentTurn === "X" ? "Sophie" : "Sairam";
        setStatus(isMyTurn ? `Your turn (${myMark}).` : `${turnName}'s turn (${currentTurn}).`);
      }
    }

    function switchMode(newMode) {
      mode = newMode;
      try { localStorage.setItem(TTT_MODE_KEY, mode); } catch {}
      modeBtns.forEach((btn) => {
        const active = btn.dataset.mode === mode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      if (titleEl) titleEl.textContent = mode === "ai" ? "the lake" : PEOPLE.companion.name;
      if (p2pBtn) p2pBtn.textContent = `vs. ${PEOPLE.companion.name}`;
      updateMyMark();
      resetBoard();
    }

    function handleCellClick(i) {
      if (locked || board[i]) return;
      if (mode === "p2p" && !myTurn()) return;

      board[i] = currentTurn;
      drawBoard();
      if (finishIfDone()) return;

      currentTurn = currentTurn === "X" ? "O" : "X";
      saveState();
      updateStatus();
      drawBoard();

      if (mode === "ai" && currentTurn === "O") {
        locked = true;
        aiTimer = setTimeout(() => {
          const move = chooseAiMove();
          board[move] = "O";
          currentTurn = "X";
          locked = false;
          saveState();
          drawBoard();
          if (!finishIfDone()) {
            updateStatus();
            drawBoard();
          }
        }, 440);
      }
    }

    // P2P sync via storage event
    function onStorage(event) {
      if (event.key !== TTT_KEY) return;
      if (mode !== "p2p") return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        const loaded = loadState();
        if (loaded) {
          drawBoard();
          updateStatus();
        }
      }, 50);
    }

    // Initialize
    updateMyMark();
    if (mode === "p2p") {
      loadState();
    }
    modeBtns.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    if (titleEl) titleEl.textContent = mode === "ai" ? "the lake" : PEOPLE.companion.name;
    if (p2pBtn) p2pBtn.textContent = `vs. ${PEOPLE.companion.name}`;

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => switchMode(btn.dataset.mode));
    });

    cells.forEach((cell) => {
      cell.addEventListener("click", () => {
        const i = Number(cell.dataset.cell);
        handleCellClick(i);
      });
    });

    resetEl.addEventListener("click", resetBoard);

    window.addEventListener("storage", onStorage);

    drawBoard();
    updateStatus();

    /* ---- truth or dare ---- */
    const card = root.querySelector("#todCard");
    const kindEl = root.querySelector("#todKind");
    const textEl = root.querySelector("#todText");
    const drawBtn = root.querySelector("#todDraw");
    let lastPrompt = -1;
    let flipTimer = null;

    function drawPrompt() {
      let index = Math.floor(Math.random() * PROMPTS.length);
      if (index === lastPrompt) index = (index + 1) % PROMPTS.length;
      lastPrompt = index;
      const prompt = PROMPTS[index];
      card.classList.remove("is-flipped");
      clearTimeout(flipTimer);
      flipTimer = setTimeout(() => {
        kindEl.textContent = prompt.kind === "truth" ? "Truth" : "Dare";
        kindEl.dataset.kind = prompt.kind;
        textEl.textContent = prompt.text;
        card.classList.add("is-flipped");
      }, 170);
    }

    drawBtn.addEventListener("click", drawPrompt);
    card.addEventListener("click", drawPrompt);

    return () => {
      clearTimeout(aiTimer);
      clearTimeout(syncTimer);
      clearTimeout(flipTimer);
      window.removeEventListener("storage", onStorage);
    };
  }

  return { html, mount };
}

/* ------------------------------------------------------------------ */
/* Memories                                                            */
/* ------------------------------------------------------------------ */

function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The photo couldn't be read."));
    };
    image.src = url;
  });
}

async function downscalePhoto(file) {
  let source;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    source = await loadPhoto(file);
  }
  const maxSide = 1100;
  const ratio = Math.min(1, maxSide / Math.max(source.width || 1, source.height || 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((source.width || 1) * ratio));
  canvas.height = Math.max(1, Math.round((source.height || 1) * ratio));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare the photo.");
  context.fillStyle = "#f3e7d2";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  source.close?.();
  let dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  if (dataUrl.length > 850_000) dataUrl = canvas.toDataURL("image/jpeg", 0.7);
  return dataUrl;
}

function memoriesRoom(place) {
  const html = `
    <div class="room-shell">
      ${roomHeader(place)}
      <div class="room-body">
        <div class="memories-head">
          <p class="hand-note">A shelf of things we don't want to forget.</p>
          <button class="btn btn--ink btn--small" id="memoryAdd" type="button">${icon("plus")} Hang a memory</button>
        </div>

        <form class="memory-form" id="memoryForm" hidden>
          <div class="memory-form__grid">
            <label class="field">
              <span>Title</span>
              <input id="memoryTitle" type="text" maxlength="60" placeholder="Name this little moment" required />
            </label>
            <label class="field">
              <span>Caption</span>
              <input id="memoryCaption" type="text" maxlength="120" placeholder="One line you'll want to remember" required />
            </label>
          </div>

          <div class="memory-form__photo">
            <span class="field__label">Photo</span>
            <input id="memoryPhoto" type="file" accept="image/*" hidden />
            <button class="photo-pick" id="memoryPick" type="button">
              <img id="memoryPreview" alt="Preview of the photo you chose" hidden />
              <span class="photo-pick__empty" id="memoryPickEmpty">${icon("camera")} Choose a photo</span>
            </button>
            <span class="photo-pick__hint" id="memoryPhotoHint">JPG, PNG, or HEIC. It gets pressed small enough to keep.</span>
          </div>

          <div class="memory-form__row">
            <label class="field field--inline">
              <span>Sticker</span>
              <select id="memorySticker">
                <option value="rose">Rose</option>
                <option value="moon">Moon</option>
                <option value="heart">Heart</option>
                <option value="coffee">Coffee</option>
                <option value="bouquet">Bouquet</option>
                <option value="letter">Letter</option>
              </select>
            </label>
            <div class="memory-form__actions">
              <button class="btn btn--ink btn--small" type="submit">Hang it up</button>
              <button class="text-btn" type="button" id="memoryCancel">Cancel</button>
            </div>
          </div>
        </form>

        <div class="memory-grid" id="memoryGrid" aria-live="polite"></div>
        <p class="room-footnote">New photos are pressed into this browser for now. They'll travel to both shores once sync is connected.</p>
      </div>
    </div>
  `;

  function mount(root) {
    const grid = root.querySelector("#memoryGrid");
    const form = root.querySelector("#memoryForm");
    const addBtn = root.querySelector("#memoryAdd");
    const cancelBtn = root.querySelector("#memoryCancel");
    const titleEl = root.querySelector("#memoryTitle");
    const captionEl = root.querySelector("#memoryCaption");
    const stickerEl = root.querySelector("#memorySticker");
    const photoInput = root.querySelector("#memoryPhoto");
    const pickBtn = root.querySelector("#memoryPick");
    const preview = root.querySelector("#memoryPreview");
    const pickEmpty = root.querySelector("#memoryPickEmpty");
    const photoHint = root.querySelector("#memoryPhotoHint");

    let memories = readStore(STORE.memories, null);
    if (!Array.isArray(memories) || !memories.length) {
      memories = SEED_MEMORIES.map((m) => ({ ...m, likes: Math.floor(Math.random() * 4) + 1, liked: false }));
    }

    let pendingPhoto = "";
    let isPreparing = false;

    function safeCrop(crop) {
      return /^\d{1,3}% \d{1,3}%$/.test(crop || "") ? crop : "50% 50%";
    }

    function safePhoto(photo) {
      return typeof photo === "string" && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo)
        ? photo
        : "";
    }

    function render() {
      grid.innerHTML = memories
        .map((memory) => {
          const photo = safePhoto(memory.photo);
          const photoStyle = photo
            ? `background-image:url('${photo}');background-size:cover;background-position:center;`
            : `background-image:url('${asset("lake.jpg")}');background-position:${safeCrop(memory.crop)};`;
          const keptBy = memory.by ? `kept by ${memory.by}` : memory.date || "kept on the lake";
          return `
          <article class="polaroid" style="--rot:${Number(memory.rotate) || 0}deg">
            <span class="polaroid__tape" aria-hidden="true"></span>
            ${
              memory.by
                ? `<button class="polaroid__remove" type="button" data-remove="${escapeHTML(
                    memory.id
                  )}" aria-label="Take this memory down" title="Take this memory down">×</button>`
                : ""
            }
            <div class="polaroid__photo ${photo ? "polaroid__photo--real" : ""}" style="${photoStyle}">
              ${stickerMarkup(memory.sticker, "polaroid__sticker")}
            </div>
            <div class="polaroid__body">
              <h3>${escapeHTML(memory.title)}</h3>
              <p>${escapeHTML(memory.caption)}</p>
              <div class="polaroid__foot">
                <span>${escapeHTML(keptBy)}</span>
                <button class="heart-btn ${memory.liked ? "is-liked" : ""}" type="button" data-like="${escapeHTML(
                  memory.id
                )}" aria-label="${memory.liked ? "Remove heart" : "Heart this memory"}">
                  ${icon("heart")}<span>${Number(memory.likes) || 0}</span>
                </button>
              </div>
            </div>
          </article>
        `;
        })
        .join("");

      grid.querySelectorAll("[data-like]").forEach((button) => {
        button.addEventListener("click", () => {
          const memory = memories.find((m) => m.id === button.dataset.like);
          if (!memory) return;
          const previous = { liked: memory.liked, likes: Number(memory.likes) || 0 };
          memory.liked = !memory.liked;
          memory.likes = Math.max(0, previous.likes + (memory.liked ? 1 : -1));
          if (!writeStore(STORE.memories, memories)) {
            memory.liked = previous.liked;
            memory.likes = previous.likes;
            toast("The heart couldn't be saved in this browser.");
            return;
          }
          render();
        });
      });

      grid.querySelectorAll("[data-remove]").forEach((button) => {
        button.addEventListener("click", () => {
          const index = memories.findIndex((memory) => memory.id === button.dataset.remove);
          if (index < 0) return;
          const [removed] = memories.splice(index, 1);
          if (!writeStore(STORE.memories, memories)) {
            memories.splice(index, 0, removed);
            toast("That memory couldn't be taken down right now.");
            return;
          }
          render();
          toast("Taken down. The grass keeps the shape of it.");
        });
      });
    }

    function resetPhoto() {
      pendingPhoto = "";
      preview.hidden = true;
      preview.removeAttribute("src");
      pickEmpty.hidden = false;
      pickBtn.classList.remove("has-photo");
      photoHint.textContent = "JPG, PNG, or HEIC. It gets pressed small enough to keep.";
    }

    function openForm() {
      form.hidden = false;
      addBtn.hidden = true;
      titleEl.focus();
    }

    function closeForm() {
      form.hidden = true;
      addBtn.hidden = false;
      form.reset();
      resetPhoto();
    }

    addBtn.addEventListener("click", openForm);
    cancelBtn.addEventListener("click", closeForm);
    pickBtn.addEventListener("click", () => photoInput.click());

    photoInput.addEventListener("change", async () => {
      const file = photoInput.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast("That file isn't a photo.");
        photoInput.value = "";
        return;
      }
      if (isPreparing) return;
      isPreparing = true;
      pickBtn.disabled = true;
      photoHint.textContent = "Pressing the photo…";
      try {
        pendingPhoto = await downscalePhoto(file);
        preview.src = pendingPhoto;
        preview.hidden = false;
        pickEmpty.hidden = true;
        pickBtn.classList.add("has-photo");
        photoHint.textContent = "Ready. Add a title and a line.";
      } catch {
        resetPhoto();
        toast("That photo couldn't be prepared. Try a JPG or PNG.");
      } finally {
        isPreparing = false;
        pickBtn.disabled = false;
        photoInput.value = "";
      }
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const title = titleEl.value.trim();
      const caption = captionEl.value.trim();
      if (!title || !caption) return;
      if (!pendingPhoto) {
        toast("Choose a photo for this memory first.");
        pickBtn.focus();
        return;
      }
      const photoCount = memories.filter((memory) => safePhoto(memory.photo)).length;
      if (photoCount >= 24) {
        toast("The shelf is full for now. Take one down before hanging another.");
        return;
      }
      const memory = {
        id: uid(),
        title,
        caption,
        photo: pendingPhoto,
        sticker: stickerEl.value,
        rotate: Number((Math.random() * 4 - 2).toFixed(2)),
        likes: 0,
        liked: false,
        date: "hung today",
        by: PEOPLE.you.name,
        byId: PEOPLE.you.id,
      };
      memories.unshift(memory);
      if (!writeStore(STORE.memories, memories)) {
        memories.shift();
        toast("This browser is out of room for another photo. Try a smaller one or take a memory down.");
        return;
      }
      render();
      closeForm();
      toast("Hung in the grasslands.");
      playPop();
    });

    render();
    return () => {};
  }

  return { html, mount };
}

/* ------------------------------------------------------------------ */
/* Letters                                                             */
/* ------------------------------------------------------------------ */

function lettersRoom(place) {
  const html = `
    <div class="room-shell">
      ${roomHeader(place)}
      <div class="room-body">
        <div class="letters-layout">
          <div class="letter-desk">
            <p class="hand-note">Write it slowly. It can wait.</p>
            <form class="letter-paper" id="letterForm">
              <div class="letter-paper__head">
                <span>Dear ${escapeHTML(PEOPLE.her.name)},</span>
                <span class="letter-paper__date" id="letterDate"></span>
              </div>
              <textarea id="letterText" rows="8" maxlength="2400" placeholder="There's something I've been wanting to tell you…"></textarea>
              <div class="letter-paper__foot">
                <label class="letter-select">
                  <span>Open</span>
                  <select id="letterWhen">
                    ${OPEN_WHEN.map((when) => `<option value="${escapeHTML(when)}">${escapeHTML(when)}</option>`).join("")}
                  </select>
                </label>
                <button class="seal-btn" id="letterSeal" type="submit">
                  <span class="seal-btn__seal">${icon("seal")}</span>
                  <span>Seal with wax</span>
                </button>
              </div>
            </form>
          </div>

          <div class="letter-stack">
            <div class="letter-stack__head">
              <h3>On the dock</h3>
              <span class="chip chip--quiet">${WELCOME_LETTER ? "1 note + yours" : "yours"}</span>
            </div>
            <div class="letter-list" id="letterList"></div>
            <button class="letter-welcome" id="openWelcome" type="button">
              <span class="letter-welcome__stamp">${icon("seal")}</span>
              <span>
                <strong>A note from the lake</strong>
                <small>open when you need a quiet moment</small>
              </span>
              ${icon("arrow-right")}
            </button>
          </div>
        </div>
        <p class="room-footnote">Letters live on this device for now. Once sync is connected, they'll wait for ${escapeHTML(PEOPLE.her.name)} on her shore.</p>
      </div>
    </div>
    <div class="letter-view" id="letterView" hidden>
      <div class="letter-view__backdrop" data-letter-close></div>
      <article class="letter-view__paper" role="dialog" aria-modal="true" aria-labelledby="letterViewTitle">
        <button class="letter-view__close" type="button" aria-label="Close letter" data-letter-close>${icon("close")}</button>
        <span class="letter-view__wax">${icon("seal")}</span>
        <span class="letter-view__from" id="letterViewFrom"></span>
        <h2 id="letterViewTitle"></h2>
        <p class="letter-view__when" id="letterViewWhen"></p>
        <div class="letter-view__text" id="letterViewText"></div>
        <span class="letter-view__date" id="letterViewDate"></span>
      </article>
    </div>
  `;

  function mount(root) {
    const form = root.querySelector("#letterForm");
    const text = root.querySelector("#letterText");
    const when = root.querySelector("#letterWhen");
    const list = root.querySelector("#letterList");
    const dateEl = root.querySelector("#letterDate");
    const view = root.querySelector("#letterView");
    const viewFrom = root.querySelector("#letterViewFrom");
    const viewTitle = root.querySelector("#letterViewTitle");
    const viewWhen = root.querySelector("#letterViewWhen");
    const viewText = root.querySelector("#letterViewText");
    const viewDate = root.querySelector("#letterViewDate");

    dateEl.textContent = new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
    }).format(new Date());

    let letters = readStore(STORE.letters, []);
    if (!Array.isArray(letters)) letters = [];

    function renderList() {
      if (!letters.length) {
        list.innerHTML = `<p class="letter-empty">No letters waiting yet. The dock is quiet.</p>`;
        return;
      }
      list.innerHTML = letters
        .map(
          (letter) => `
          <button class="envelope" type="button" data-letter="${escapeHTML(letter.id)}">
            <span class="envelope__seal">${icon("seal")}</span>
            <span class="envelope__copy">
              <strong>Open ${escapeHTML(letter.when)}</strong>
              <small>${escapeHTML(letter.date)}</small>
            </span>
            ${icon("arrow-right")}
          </button>
        `
        )
        .join("");
      list.querySelectorAll("[data-letter]").forEach((button) => {
        button.addEventListener("click", () => {
          const letter = letters.find((l) => l.id === button.dataset.letter);
          if (letter) openLetter(letter);
        });
      });
    }

    function openLetter(letter) {
      viewFrom.textContent = `From ${letter.from}`;
      viewTitle.textContent = `Open ${letter.when}`;
      viewWhen.textContent = letter.when;
      viewText.textContent = letter.text;
      viewDate.textContent = letter.date;
      view.hidden = false;
      requestAnimationFrame(() => view.classList.add("is-open"));
      view.querySelector(".letter-view__close")?.focus();
    }

    function closeLetter() {
      view.classList.remove("is-open");
      setTimeout(() => {
        view.hidden = true;
      }, 260);
    }

    view.querySelectorAll("[data-letter-close]").forEach((el) => el.addEventListener("click", closeLetter));

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const body = text.value.trim();
      if (!body) {
        text.focus();
        form.classList.add("is-shaking");
        setTimeout(() => form.classList.remove("is-shaking"), 500);
        toast("A letter needs a few words first.");
        return;
      }
      const letter = {
        id: uid(),
        from: PEOPLE.you.name,
        when: when.value,
        date: new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date()),
        text: body,
      };
      letters.unshift(letter);
      writeStore(STORE.letters, letters);
      renderList();
      text.value = "";
      form.classList.add("is-sealing");
      setTimeout(() => form.classList.remove("is-sealing"), 900);
      toast("Sealed. It will wait on the dock.");
      playPop();
    });

    root.querySelector("#openWelcome").addEventListener("click", () => openLetter(WELCOME_LETTER));

    renderList();
    return () => {};
  }

  return { html, mount };
}

/* ------------------------------------------------------------------ */
/* Calls                                                               */
/* ------------------------------------------------------------------ */

function callsRoom(place) {
  const html = `
    <div class="room-shell">
      ${roomHeader(place)}
      <div class="room-body">
        <div class="call-layout">
          <div class="call-stage beacon-stage" id="beaconStage" data-beacon="off">
            <span class="call-orbit call-orbit--one"></span>
            <span class="call-orbit call-orbit--two"></span>

            <div class="beacon-visual" aria-hidden="true">
              <span class="beacon-visual__halo"></span>
              <span class="beacon-visual__beam beacon-visual__beam--left"></span>
              <span class="beacon-visual__beam beacon-visual__beam--right"></span>
              <span class="beacon-visual__tower">
                <span class="beacon-visual__roof"></span>
                <span class="beacon-visual__lamp"><span class="beacon-visual__flame"></span></span>
                <span class="beacon-visual__body"><i></i><i></i></span>
                <span class="beacon-visual__base"></span>
              </span>
            </div>

            <p class="beacon-status" id="beaconStatus">The lamp is dark.</p>
            <p class="call-sub" id="beaconPeople">No one has lit it yet.</p>
            <button class="btn btn--ink beacon-toggle" id="beaconBtn" type="button" aria-pressed="false">
              Light my lamp
            </button>
            <button class="text-btn beacon-bell" id="bellBtn" type="button">${icon("bell")} Ring the bell</button>
          </div>

          <div class="call-side">
            <div class="call-people">
              <div class="call-person">
                <span class="call-avatar">${escapeHTML(PEOPLE.her.initial)}</span>
                <span><strong>${escapeHTML(PEOPLE.her.name)}</strong><small>${escapeHTML(PEOPLE.her.place)}</small></span>
              </div>
              <span class="call-join">${icon("heart")}</span>
              <div class="call-person">
                <span class="call-avatar call-avatar--you">${escapeHTML(PEOPLE.you.initial)}</span>
                <span><strong>${escapeHTML(PEOPLE.you.name)}</strong><small>your shore</small></span>
              </div>
            </div>
            <div class="call-clocks" id="callClocks"></div>
            <p class="call-difference" id="callDifference"></p>
            <div class="call-panel" id="callPanel" hidden>
              <span class="call-panel__spark">${icon("spark")}</span>
              <h3>The bell is ringing.</h3>
              <p>A private Jitsi room is ready in a new tab. Keep the link between the two of you.</p>
              <a class="btn btn--ink" id="callLink" href="#" target="_blank" rel="noopener noreferrer">${icon("external")} Open the call room</a>
              <div class="call-panel__actions">
                <button class="text-btn" id="copyCall" type="button">${icon("copy")} Copy link</button>
                <button class="text-btn" id="hideCall" type="button">Not now</button>
              </div>
            </div>
            <p class="room-footnote">The lamp is shared across tabs in this browser for now. When you're on two phones, connect a free sync backend — the steps are in HOSTING.md.</p>
          </div>
        </div>
      </div>
    </div>
  `;

  function mount(root) {
    const stage = root.querySelector("#beaconStage");
    const status = root.querySelector("#beaconStatus");
    const people = root.querySelector("#beaconPeople");
    const beaconBtn = root.querySelector("#beaconBtn");
    const bell = root.querySelector("#bellBtn");
    const panel = root.querySelector("#callPanel");
    const link = root.querySelector("#callLink");
    const copy = root.querySelector("#copyCall");
    const hide = root.querySelector("#hideCall");
    const clocks = root.querySelector("#callClocks");
    const difference = root.querySelector("#callDifference");
    let ringTimer = null;

    let slug = readStore(STORE.callRoom, null);
    if (!slug || typeof slug !== "string") {
      slug = `deux-au-lac-${Math.random().toString(36).slice(2, 8)}-${Math.random().toString(36).slice(2, 8)}`;
      writeStore(STORE.callRoom, slug);
    }
    const url = `https://meet.jit.si/${slug}`;
    link.href = url;

    function renderClocks() {
      const her = formatInZone(PEOPLE.her.tz);
      const you = formatInZone(PEOPLE.you.tz);
      clocks.innerHTML = `
        <div class="call-clock"><span>${escapeHTML(PEOPLE.her.name)}</span><strong>${escapeHTML(her.time)}</strong><small>${escapeHTML(sleepLabel(her.hour))}</small></div>
        <div class="call-clock"><span>${escapeHTML(PEOPLE.you.name)}</span><strong>${escapeHTML(you.time)}</strong><small>${escapeHTML(sleepLabel(you.hour))}</small></div>
      `;
      difference.textContent = `${PEOPLE.her.name} is ${timeDifferenceLabel(PEOPLE.her.tz, PEOPLE.you.tz)}.`;
    }
    renderClocks();
    const clockTimer = window.setInterval(renderClocks, 30000);

    function paintBeacon(beacon) {
      stage.dataset.beacon = beacon.mode;
      stage.classList.toggle("is-mine", beacon.mine);
      beaconBtn.textContent = beacon.mine ? "Douse my lamp" : "Light my lamp";
      beaconBtn.setAttribute("aria-pressed", String(beacon.mine));
      beaconBtn.classList.toggle("is-lit", beacon.mine);

      if (beacon.mode === "both") {
        status.textContent = "Both shores are awake. The lamp burns red.";
      } else if (beacon.mode === "one" && beacon.mine) {
        status.textContent = `Your light is on. Waiting for ${beacon.companion.name} to answer.`;
      } else if (beacon.mode === "one") {
        status.textContent = `${beacon.companion.name} lit the lamp. The light is on for you.`;
      } else {
        status.textContent = "The lamp is dark.";
      }

      people.innerHTML = IDENTITIES.map(
        (person) => `
          <span class="beacon-person ${beacon.lights[person.id] ? "is-lit" : ""}">
            <span class="beacon-person__dot"></span>${escapeHTML(person.name)}
          </span>
        `
      ).join('<span class="beacon-person__sep">·</span>');
    }

    const unsubscribe = subscribeBeacon(paintBeacon);

    beaconBtn.addEventListener("click", () => {
      const next = toggleMyLight();
      if (next.mode === "both") {
        chimeBell();
        toast("Both lights are on. The lamp burns red.");
      } else if (next.mine) {
        chimeBell();
        toast("Your light is on.");
      } else {
        toast("Your light is dark again.");
      }
    });

    function ring() {
      bell.classList.remove("is-ringing");
      void bell.offsetWidth;
      bell.classList.add("is-ringing");
      chimeBell();
      clearTimeout(ringTimer);
      ringTimer = setTimeout(() => {
        panel.hidden = false;
        panel.classList.add("is-visible");
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 720);
    }

    bell.addEventListener("click", ring);

    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(url);
        toast("Call link copied.");
      } catch {
        toast("Couldn't copy the link — select it from the call room instead.");
      }
    });

    hide.addEventListener("click", () => {
      panel.classList.remove("is-visible");
      setTimeout(() => {
        panel.hidden = true;
      }, 250);
    });

    return () => {
      clearInterval(clockTimer);
      clearTimeout(ringTimer);
      unsubscribe();
    };
  }

  return { html, mount };
}
