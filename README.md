# Deux au Lac

A private, scrollable lake map for **Sairam & Sophie**.

Six places sit deeper and deeper in the water: the Shore, the Letter Dock, the Island, the Lighthouse, the House, and the Grasslands. Each one opens a small room: letters, chat, calls, games, and memories.

The sky over the lake follows the local clock — dawn pinks, bright afternoon blues, golden hour, dusk, and a starry night with the **real moon phase** for tonight.

---

## What’s inside

| Place | Room | What happens there |
|-------|------|-------------------|
| I · The Shore | — | Entry, live clocks for both shores |
| II · The Letter Dock | **Letters** | Seal wax letters for later; open-when notes |
| III · The Island | **Chat** | Tiny messages that float like leaves |
| IV · The Lighthouse | **Calls** | A shared lamp: dark → one light (warm) → both (red). **The light goes out when you close the page.** |
| V · The House | **Games** | Tic-tac-toe (vs. the lake or vs. each other) and Truth-or-Dare |
| VI · The Grasslands | **Memories** | Add photos (downscaled, cached in IndexedDB), captions, hearts |

### Alive details
- **Real moon** — calculated from the synodic month; shows the correct crescent/gibbous/full shape and name (e.g., “Waxing gibbous”).
- **Stars** — layered, slowly twinkling.
- **Birds** — paper-cut silhouettes drifting across the sky (hidden at night).
- **Fish** — white and ink fish that leap from the water at random intervals.
- **“See the other side” button** in the top bar — instantly swaps your view to the other person’s shore (clocks, signature, lighthouse state).

---

## Run it locally

```bash
npm install
npm run dev
```

Open <http://localhost:5173>.

To preview the production build:

```bash
npm run build
npm run preview
```

### Preview a particular sky

Append `?hour=21` (or any hour `0`–`24`) to the URL to freeze the lake at that time of day. This is only for previewing the colour grade.

---

## Deploy for free

See **[HOSTING.md](HOSTING.md)** for a step-by-step guide to deploy on **Vercel** (or Netlify, Cloudflare Pages, GitHub Pages) with a custom domain and the private two-account login.

The site runs without a backend. To make the two phones share the same lake, add a free Firebase Realtime Database, enable Email/Password Authentication, and copy the `VITE_FIREBASE_*` values plus `VITE_ALLOWED_UIDS` from `.env.example` into Vercel. HOSTING.md walks through the project, accounts, UID-locked rules, and environment variables.

The build is a plain static site with relative asset paths (`base: "./"`), so it works at a domain root **and** under a subpath.

---

## Login and privacy

There are two modes:

**With Firebase configured** (shared mode):

- The gate is a real Firebase **Email/Password** login.
- Only accounts whose UIDs appear in `VITE_ALLOWED_UIDS` are accepted by the app.
- `database.rules.json` independently allows reads and writes only for those same UIDs.
- Sessions use `browserSessionPersistence`; closing the browser asks you to sign in again.
- **Lock this device** signs out and returns to the email gate.
- The Firebase web config is public in the bundle by design. The password and the UID rules are what protect the data.

**Without Firebase** (local preview):

- **Username**: `root`
- **Password**: `root`

After login you choose **Sophie** or **Sairam**. Your choice persists in `localStorage`; you can switch anytime from the top-bar avatar button.

> The local `root` / `root` gate is cosmetic and only suitable for development on your own device. For a shared or public URL, use the Firebase Email/Password setup in HOSTING.md.

---

## What is shared today

Without Firebase keys, everything still works on one browser: rooms use
`localStorage`, photos and voice notes use IndexedDB, and the light syncs
across tabs through the `storage` event.

With the `VITE_FIREBASE_*` values **and a non-empty `VITE_ALLOWED_UIDS`**
configured, Firebase Realtime Database carries the same lake between both
phones, and only the allowlisted accounts can reach it:

- the lighthouse lamp (and its disconnect signal)
- chat text, photos, and voice notes
- letters
- photo memories, captions, and hearts
- the shared tic-tac-toe board
- the Jitsi call-room link

The AI tic-tac-toe game and Truth-or-Dare stay local. Photos are downscaled to
1000px JPEGs and cached in IndexedDB first, so reopening the site doesn't
re-download them. Without Firebase the site falls back to local-only mode. With
Firebase configured but unreachable, the gate stays closed until sign-in
succeeds, so the lake stays behind the locked gate.

---

## Fonts

Cormorant Garamond, Caveat, and Jost are self-hosted through Fontsource, so the build does not call Google Fonts.

---

## Assets

- `public/lake.jpg` — the painted lake
- `public/stickers/*.webp` — card and memory stickers
- `public/pop.mp3` — small UI sound
- the six place landmarks are hand-drawn SVGs in `index.html` for now; custom watercolor scenes can replace them later

---

## Tech stack

- Vite + vanilla ES modules
- GSAP for smooth interpolation
- Lenis for inertial scrolling
- Fontsource for self-hosted fonts
- Firebase Authentication (Email/Password + UID allowlist) and Realtime Database (optional) for secure cross-device sync; the app runs locally without it