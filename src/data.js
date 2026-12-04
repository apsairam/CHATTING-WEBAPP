import { asset } from "./assets.js";

const SOPHIE = {
  id: "sophie",
  name: "Sophie",
  initial: "So",
  place: "Philippines",
  note: "the far shore",
  tz: "Asia/Manila",
};

const SAIRAM = {
  id: "sairam",
  name: "Sairam",
  initial: "Sr",
  place: "the other shore",
  note: "your side of the water",
  // Change this if Sairam is ever in a different time zone.
  tz: "Asia/Kolkata",
};

export const IDENTITIES = [SOPHIE, SAIRAM];

function viewerRecord(person) {
  return { ...person, place: "your shore" };
}

/**
 * `PEOPLE.you` is always the person using this browser and `PEOPLE.her` is
 * always the other shore. The pair is swapped when someone switches identity.
 */
export const PEOPLE = {
  you: viewerRecord(SAIRAM),
  her: { ...SOPHIE },
  viewer: viewerRecord(SAIRAM),
  companion: { ...SOPHIE },
};

export function setViewerIdentity(id) {
  const isSophie = id === "sophie";
  const viewer = isSophie ? SOPHIE : SAIRAM;
  const companion = isSophie ? SAIRAM : SOPHIE;
  PEOPLE.viewer = viewerRecord(viewer);
  PEOPLE.companion = { ...companion };
  PEOPLE.you = PEOPLE.viewer;
  PEOPLE.her = PEOPLE.companion;
  return PEOPLE;
}

export function getPerson(id) {
  const person = IDENTITIES.find((item) => item.id === id);
  return person ? { ...person } : null;
}

/**
 * Marker coordinates are in the lake painting's 1536 × 1024 coordinate space.
 * camera.focus is the same coordinate, normalised to 0–1.
 * camera.target is where that focus should sit on screen (0–1 of the viewport).
 *
 * The journey travels deeper into the lake, from the shore at the lower left,
 * past the letter dock and island, on to the lighthouse and house, and finally
 * up into the far grasslands.
 */
export const PLACES = [
  {
    id: "shore",
    chapter: "I",
    name: "The Shore",
    mapLabel: "The Shore",
    mapSub: "start here",
    dockLabel: "Shore",
    kicker: "A map for two",
    title: "Deux au Lac",
    subtitle: "Somewhere between your shore and mine.",
    body: "A lake made only for Sairam and Sophie. Not a feed, not a hurry — a place for talking, playing, and keeping the things we want to remember. Begin at the flowers, and follow the water in.",
    bullets: [],
    cta: "Begin the walk",
    room: null,
    sticker: null,
    side: "left",
    marker: { x: 300, y: 780 },
    camera: {
      focus: { x: 0.5, y: 0.5 },
      scale: 0.94,
      target: { x: 0.5, y: 0.5 },
    },
  },
  {
    id: "letters",
    chapter: "II",
    name: "The Letter Dock",
    mapLabel: "The Letter Dock",
    mapSub: "write",
    dockLabel: "Letters",
    kicker: "Chapter II · The Letter Dock",
    title: "Words that wait",
    subtitle: "Write now. Open when it's time.",
    body: "Before we go further, leave something on the dock. Seal a letter with wax for a hard day, a birthday, or a night when one of us misses the lake.",
    bullets: [
      "Letters sealed for later",
      "Open-when notes",
      "A slower way to say it",
    ],
    cta: "Leave a letter",
    room: "letters",
    sticker: "letter",
    side: "left",
    marker: { x: 515, y: 690 },
    camera: {
      focus: { x: 0.3353, y: 0.6738 },
      scale: 1.46,
      target: { x: 0.67, y: 0.5 },
    },
  },
  {
    id: "chat",
    chapter: "III",
    name: "The Island",
    mapLabel: "The Island",
    mapSub: "talk",
    dockLabel: "Island",
    kicker: "Chapter III · The Island",
    title: "Where we talk",
    subtitle: "A lantern, a blanket, and the whole lake.",
    body: "Our little camp in the middle of the water. Leave a voice note, a photo of your morning, or just a line to say you're here. The lantern stays lit.",
    bullets: [
      "Voice notes, photos, and small hellos",
      "Replies that wait for the right time",
      "A light left on for the other shore",
    ],
    cta: "Step onto the island",
    room: "chat",
    sticker: "rose",
    side: "right",
    marker: { x: 690, y: 565 },
    camera: {
      focus: { x: 0.4492, y: 0.5518 },
      scale: 1.5,
      target: { x: 0.33, y: 0.47 },
    },
  },
  {
    id: "calls",
    chapter: "IV",
    name: "The Lighthouse",
    mapLabel: "The Lighthouse",
    mapSub: "signal",
    dockLabel: "Beacon",
    kicker: "Chapter IV · The Lighthouse",
    title: "Signal when you're here",
    subtitle: "One light across the water.",
    body: "When one of you lights the lamp, the other sees it across the water. When both of you light it, the light turns red. Ring the bell if you want to talk while it burns.",
    bullets: [
      "A lamp for both shores",
      "Both clocks, side by side",
      "A red light when you're both here",
    ],
    cta: "Light the lamp",
    room: "calls",
    sticker: "dove",
    side: "left",
    marker: { x: 1000, y: 515 },
    camera: {
      focus: { x: 0.651, y: 0.5029 },
      scale: 1.55,
      target: { x: 0.62, y: 0.48 },
    },
  },
  {
    id: "games",
    chapter: "V",
    name: "The House",
    mapLabel: "The House",
    mapSub: "play",
    dockLabel: "House",
    kicker: "Chapter V · The House",
    title: "A little friendly trouble",
    subtitle: "Board games, dares, and a warm window.",
    body: "The door is open. Tic-tac-toe, Truth or Dare, and games you can leave for later. No scores that matter — only the laughing.",
    bullets: [
      "Tic-tac-toe by the window",
      "Truth or Dare, drawn from the lake",
      "Slow games for different time zones",
    ],
    cta: "Step inside the house",
    room: "games",
    sticker: "toast",
    side: "right",
    marker: { x: 1185, y: 610 },
    camera: {
      focus: { x: 0.7715, y: 0.5957 },
      scale: 1.52,
      target: { x: 0.31, y: 0.47 },
    },
  },
  {
    id: "memories",
    chapter: "VI",
    name: "The Grasslands",
    mapLabel: "The Grasslands",
    mapSub: "keep",
    dockLabel: "Meadow",
    kicker: "Chapter VI · The Grasslands",
    title: "Things we kept",
    subtitle: "A picnic under the open sky.",
    body: "The far bank, where the grass grows tall and the water goes quiet. The first hello. The song at 2 a.m. The plans we keep making. Hang another memory here.",
    bullets: [
      "A growing wall of polaroids",
      "Captions in our own words",
      "Room for the ones still coming",
    ],
    cta: "Walk into the grass",
    room: "memories",
    sticker: "bouquet",
    side: "left",
    marker: { x: 1320, y: 455 },
    camera: {
      focus: { x: 0.8594, y: 0.4443 },
      scale: 1.6,
      target: { x: 0.68, y: 0.46 },
    },
  },
];

export const SEED_MESSAGES = [
  {
    id: "seed-1",
    fromId: "sophie",
    type: "text",
    text: "The lake looks like the painting today. I wish you could see it from here.",
    time: "8:12 AM",
    at: 1735689600000,
  },
  {
    id: "seed-2",
    fromId: "sairam",
    type: "text",
    text: "Send me a photo? It's still dark on my side.",
    time: "8:14 AM",
    at: 1735689720000,
  },
  {
    id: "seed-3",
    fromId: "sophie",
    type: "sticker",
    src: asset("stickers/rose.webp"),
    text: "for you",
    time: "8:15 AM",
    at: 1735689780000,
  },
  {
    id: "seed-4",
    fromId: "sophie",
    type: "text",
    text: "Later. First tell me what you're doing today.",
    time: "8:16 AM",
    at: 1735689840000,
  },
  {
    id: "seed-5",
    fromId: "sairam",
    type: "text",
    text: "Making tea and pretending the lake is outside my window.",
    time: "8:17 AM",
    at: 1735689900000,
  },
  {
    id: "seed-6",
    fromId: "sophie",
    type: "text",
    text: "It is now. I'll send you the sound of the water.",
    time: "8:18 AM",
    at: 1735689960000,
  },
];

export const PROMPTS = [
  { kind: "truth", text: "What was your honest first impression of me when we first talked?" },
  { kind: "truth", text: "What's a small thing I do that instantly makes your day better?" },
  { kind: "truth", text: "Which place in the Philippines would you show me first?" },
  { kind: "truth", text: "What song have you been replaying lately because it reminds you of us?" },
  { kind: "truth", text: "What's a story of yours that you've told no one but me?" },
  { kind: "truth", text: "What do you imagine I'm like in person compared to how I am online?" },
  { kind: "truth", text: "If we met tomorrow, what's the first thing you'd drag me to do?" },
  { kind: "truth", text: "What's the weirdest thing currently in your search history?" },
  { kind: "truth", text: "What's a compliment someone gave you once that you never forgot?" },
  { kind: "truth", text: "If you had to describe our friendship using only three emojis, which ones?" },
  { kind: "dare", text: "Send a voice note singing the chorus of the last song you listened to." },
  { kind: "dare", text: "Send me the last photo in your camera roll. No cheating." },
  { kind: "dare", text: "Describe the view from your window like a nature documentary narrator." },
  { kind: "dare", text: "Type your next three messages to me entirely in rhymes." },
  { kind: "dare", text: "Write my name on your hand and send me the photo." },
  { kind: "dare", text: "Do your best impression of how I text. Voice note, please." },
  { kind: "dare", text: "Send me three songs that describe our friendship, with reasons." },
  { kind: "dare", text: "Compliment me in the most dramatic Shakespeare style you can manage." },
  { kind: "dare", text: "Draw me from memory in 60 seconds and send your masterpiece." },
  { kind: "dare", text: "Tell me one thing you're looking forward to this week." },
];

export const SEED_MEMORIES = [
  {
    id: "m1",
    title: "The first hello",
    caption: "A message that started all of this.",
    crop: "22% 78%",
    sticker: "rose",
    rotate: -3,
  },
  {
    id: "m2",
    title: "Your side of the sky",
    caption: "You sent the sunrise; I sent the moon.",
    crop: "72% 30%",
    sticker: "moon",
    rotate: 2,
  },
  {
    id: "m3",
    title: "The song at 2 a.m.",
    caption: "Still on repeat.",
    crop: "50% 55%",
    sticker: "heart",
    rotate: -1.5,
  },
  {
    id: "m4",
    title: "A mango tree, someday",
    caption: "A plan we keep making.",
    crop: "35% 42%",
    sticker: "leaf",
    rotate: 3,
  },
  {
    id: "m5",
    title: "The night we couldn't stop laughing",
    caption: "My cheeks hurt for an hour.",
    crop: "80% 70%",
    sticker: "coffee",
    rotate: -2,
  },
  {
    id: "m6",
    title: "The lake between us",
    caption: "Not a distance. A place to meet.",
    crop: "50% 82%",
    sticker: "bouquet",
    rotate: 1.5,
  },
];

export const OPEN_WHEN = [
  "when you miss the lake",
  "when you can't sleep",
  "when you need a small win",
  "on a hard day",
  "just because",
];

export const WELCOME_LETTER = {
  id: "welcome",
  from: "The lake",
  when: "when you need a quiet moment",
  date: "the first time you found this place",
  text: `If you're reading this, you found the lake.

There is no hurry here. The water will keep the light, the island will keep a place for you, and the grasslands will hold whatever you decide to leave.

Come back when you need a small place that belongs only to the two of you.`,
};
