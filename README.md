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
- **A small message lamp** on the right — gathers new chat, letters, memories, tic-tac-toe turns, and Truth-or-Dare draws under the place they came from. The list is remembered per device, so things sent while you were away are still waiting.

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

See **[HOSTING.md](HOSTING.md)** for a step-by-step guide to deploy on **Vercel** (or Netlify, Cloudflare Pages, GitHub Pages) with a custom domain, a simple username/password gate, and Firebase storage for chats and photos.

The site runs without a backend. To make the two phones share the same lake, add a free Firebase Realtime Database and copy the `VITE_FIREBASE_*` values from `.env.example` into Vercel. This setup does **not** use Firebase Authentication; the database rules are public under `deux-au-lac`, so keep the deployment URL private. HOSTING.md walks through the project, gate, rules, and environment variables.

The build is a plain static site with relative asset paths (`base: "./"`), so it works at a domain root **and** under a subpath.

---

## Login and privacy

The gate is a simple **client-side** username/password screen. Set your own values with:

```dotenv
VITE_SITE_USERNAME=your-username
VITE_SITE_PASSWORD=your-password
```

If unset, the defaults are:

- **Username**: `root`
- **Password**: `root`

After login you choose **Sophie** or **Sairam**. Your choice persists in `localStorage`; you can switch anytime from the top-bar avatar button.

> The credentials are baked into the browser bundle, so this is a privacy curtain, not real security. Keep the deployment URL unlisted, use a unique password, and do not store sensitive documents. With Firebase enabled, the database is public under `deux-au-lac` — anyone who gets the database URL can read or write it directly.

---

## What is shared today

Without Firebase keys, everything still works on one browser: rooms use
`localStorage`, photos and voice notes use IndexedDB, and the light syncs
across tabs through the `storage` event.

With the `VITE_FIREBASE_*` values configured, Firebase Realtime Database carries
the same lake between both phones:

- the lighthouse lamp (and its disconnect signal)
- chat text, photos, and voice notes
- letters
- photo memories, captions, and hearts
- the shared tic-tac-toe board
- Truth-or-Dare draws (both phones flip to the same card)
- the Jitsi call-room link

The unread inbox is local to each device: it watches the shared nodes and keeps
its own seen timestamps in `localStorage`, so activity that arrived while the
other phone was closed still appears under the right place. The AI
tic-tac-toe game stays local. Photos are downscaled to 1000px JPEGs and cached
in IndexedDB first, so reopening the site doesn't re-download them. Without
Firebase the site falls back to local-only mode.

> The Firebase rules are public under `deux-au-lac` because this setup does not
> use Firebase Authentication. Anyone who gets the database URL can read or
> write the lake directly. The deployment URL is the only privacy boundary, so
> keep it unlisted. For real account protection, use the `secure-auth-backup`
> branch.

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
- Firebase Realtime Database (optional) for cross-device sync; no Firebase Authentication, and the app runs locally without it