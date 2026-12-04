# Hosting Deux au Lac on Vercel (free, $0)

This guide walks you through deploying the site to Vercel with a custom domain, keeping it free forever.

---

## Prerequisites

- A GitHub (or GitLab/Bitbucket) account
- A Vercel account (free tier) — sign up at <https://vercel.com/signup> with GitHub
- This project pushed to a Git repository

---

## 1. Push the project to GitHub

```bash
# In the project folder
git init
git add .
git commit -m "Initial commit: Deux au Lac"
# Create a new repo on GitHub (private is fine), then:
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M Main
git push -u origin Main
```

---

## 2. Import the repo in Vercel

1. Open <https://vercel.com/new>
2. Click **Import Git Repository** → select your repo
3. **Framework Preset**: Vite (auto-detected)
4. **Build Command**: `npm run build` (pre-filled)
5. **Output Directory**: `dist` (pre-filled)
6. **Install Command**: `npm install` (pre-filled)
7. **Root Directory**: `.` (if your project is at the repo root)
8. Click **Deploy**

Vercel will build and give you a URL like `https://deux-au-lac-abc123.vercel.app`.

---

## 3. Add a custom domain (optional, free)

1. In the Vercel project dashboard → **Settings** → **Domains**
2. Click **Add** → enter your domain (e.g., `lake.ourplace.com`)
3. Vercel will show DNS records to add at your registrar:
   - **A record** → `76.76.21.21` (for apex domains)
   - **CNAME** → `cname.vercel-dns.com` (for subdomains)
4. Add those records in your DNS provider (Cloudflare, Namecheap, GoDaddy, etc.)
5. Wait for propagation (usually < 5 min). Vercel will provision HTTPS automatically.

---

## 4. Change the login credentials (important)

The default `root` / `root` is only for local testing. **Change it before sharing the live URL.**

Edit `src/auth.js`:

```js
const USERNAME = "your-chosen-username";
const PASSWORD = "your-chosen-password";
```

Commit and push — Vercel auto-redeploys.

```bash
git add src/auth.js
git commit -m "Update login credentials"
git push
```

> **Note**: This is still a client-side gate, not real authentication. Anyone with the URL and dev-tools can see the credentials. Keep the link private (unlisted), or switch to Firebase email/password auth (see §6).

---

## 5. Connect Firebase (free, shared between both phones)

The site is already wired for Firebase. Without the keys it runs in local-only
mode; with the keys, the lighthouse, chat, letters, photos, tic-tac-toe board,
and call link are shared.

### 5.1 Create the project and database

1. Open <https://console.firebase.google.com> → **Add project**.
2. Give it a private name (for example `deux-au-lac`). Google Analytics is not needed.
3. In the left menu, open **Build → Realtime Database → Create Database**.
4. Pick the region closest to you (Singapore `asia-southeast1` is a good choice for the Philippines and India).
5. Choose **Start in test mode** for now. You will replace the rules in step 5.4.

### 5.2 Enable anonymous sign-in

1. Open **Build → Authentication → Get started**.
2. Open the **Sign-in method** tab.
3. Enable **Anonymous** and save.

The app signs each visitor in anonymously so the database rules can require a
signed-in user without adding another password screen.

### 5.3 Copy the web config

1. Open **Project settings** (gear icon) → **General**.
2. Scroll to **Your apps** → **Web** (`</>`).
3. Register the app (nickname `deux-au-lac`) and copy the `firebaseConfig` values.

Create `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Then fill it in:

```dotenv
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=deux-au-lac.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://deux-au-lac-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=deux-au-lac
VITE_FIREBASE_STORAGE_BUCKET=deux-au-lac.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
```

`VITE_FIREBASE_DATABASE_URL` is the important one. Copy the exact URL shown at
the top of the Realtime Database page.

Restart the dev server:

```bash
npm run dev
```

The room header should now say **shared** instead of **this device**.

### 5.4 Put the database rules in place

The repository includes `database.rules.json`:

```json
{
  "rules": {
    "deux-au-lac": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

Paste that into **Realtime Database → Rules → Publish**. Or, with the Firebase
CLI:

```bash
npx firebase-tools login
npx firebase-tools deploy --only database
```

The rules keep the lake under the `deux-au-lac` path and require a signed-in
(anonymous) visitor. The app writes nothing outside that path.

### 5.5 Add the same variables to Vercel

1. Vercel → your project → **Settings → Environment Variables**.
2. Add each `VITE_FIREBASE_*` variable from `.env.local`.
3. Apply them to **Production**, **Preview**, and **Development**.
4. Redeploy (or push a commit). Vite bakes these values into the build.

---

## 6. What syncs, and how photos are cached

| Feature | Shared through Firebase | Kept locally as a fast cache |
|---------|-------------------------|------------------------------|
| Lighthouse lamp | ✅ both phones | ✅ last known state |
| Chat text | ✅ | ✅ last 200 messages |
| Chat photos and voice notes | ✅ base64 in Realtime Database | ✅ IndexedDB |
| Letters | ✅ | ✅ |
| Photo memories + hearts | ✅ metadata and photo nodes | ✅ IndexedDB |
| Tic-tac-toe P2P | ✅ shared board | ✅ last board |
| Jitsi call link | ✅ same room on both phones | ✅ |
| Truth or Dare | local draw | — |
| Tic-tac-toe vs. the lake | local AI game | ✅ separate AI board |

### Photo cache behavior

- A chosen photo is downscaled in the browser to a **1000px JPEG**, usually
  under ~400 KB as a base64 data URL.
- The base64 is written to **IndexedDB** (`deux-au-lac-cache-v1` → `media`)
  before anything is sent to Firebase.
- On the next visit, photos are read from IndexedDB immediately. Firebase is
  only asked for photos this device has never seen.
- Memories metadata stays in `localStorage`, stripped of image data, so the
  JSON stays tiny.
- Old versions stored full base64 photos inside `localStorage`. On first load
  those are automatically moved into IndexedDB and removed from localStorage.
- The shelf is soft-capped at **24 photos** to stay comfortably inside the
  Firebase Spark free tier (1 GB storage, 10 GB/month download).

### Privacy note

The `root` / `root` gate is a private-feeling front door, not real security.
The Firebase web config is visible in the browser bundle, and Anonymous auth
means anyone who finds the URL can create a session. Keep the deployed URL
unlisted. For stronger privacy later, switch to Firebase email/password auth
for the two of you and change the rules to allow only your two UIDs.

---

## 7. Troubleshooting

| Symptom | Fix |
|---------|-----|
| **Blank page / 404 on refresh** | Ensure `vite.config.js` has `base: "./"` (it does). Vercel serves SPAs correctly by default. |
| **Fonts not loading** | Fonts are self-hosted via Fontsource; they’re bundled. Check the Network tab for 404s on `.woff2` files. |
| **Rooms say “this device” instead of “shared”** | The `VITE_FIREBASE_*` variables are missing from the build. Add them in Vercel and redeploy. |
| **Lighthouse never lights on the other phone** | Check that Anonymous sign-in is enabled (§5.2), the database rules are published (§5.4), and `VITE_FIREBASE_DATABASE_URL` is the exact URL from the console. |
| **Photos show “developing…” forever** | The photo node is still uploading, or the database rules block reads. Check the browser console and the Realtime Database → Data tab. |
| **Custom domain shows “Invalid SSL”** | Wait 10–15 min after DNS propagates; Vercel provisions Let’s Encrypt automatically. |
| **Build fails with “out of memory”** | The build is small (~420 kB JS / ~132 kB gzip). If it happens, add `NODE_OPTIONS=--max-old-space-size=4096` in Vercel build env. |

---

## 8. Updating the site

```bash
# Make changes locally
npm run build   # optional local check
git add .
git commit -m "Describe the change"
git push        # Vercel auto-deploys
```

Every push to your production branch (`Main` in this repository) triggers a new deploy. Preview deploys are created for pull requests automatically.

---

## 9. Costs

| Item | Cost |
|------|------|
| Vercel Hobby plan | $0/month (unlimited personal projects, 100 GB bandwidth) |
| Custom domain | ~$10–15/year at your registrar (Vercel doesn’t charge) |
| Firebase Spark | $0/month (1 GB stored, 10 GB/month downloaded) |

Total: **$0/month** for hosting + domain registration only.

---

## 10. One-command cheat sheet

```bash
# First time only
git init && git add . && git commit -m "init"
gh repo create deux-au-lac --private --source=. --push
# Then in browser: vercel.com/new → import the repo → Deploy

# Later updates
git commit -am "tweak" && git push
```

That’s it. The lake is live. 🌙