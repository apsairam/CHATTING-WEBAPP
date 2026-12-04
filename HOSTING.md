# Hosting Deux au Lac on Vercel (free, $0)

This guide walks you through deploying the site to Vercel with a custom domain, a simple username/password gate, and optional Firebase storage for chats and photos.

> **This setup is privacy by obscurity, not real security.** The username and password live in the browser bundle. The Firebase database is public when sync is enabled. Keep the deployment URL private and do not store anything you would be devastated to lose.

---

## Prerequisites

- A GitHub (or GitLab/Bitbucket) account
- A Vercel account (free tier) — sign up at <https://vercel.com/signup> with GitHub
- This project pushed to a Git repository
- Optional: a free Firebase account for cross-device chats and photos

---

## 1. Push the project to GitHub

```bash
# In the project folder
git init
git add .
git commit -m "Initial commit: Deux au Lac"
# Create a new repo on GitHub, then:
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

## 4. Set the site username and password

The gate is a simple client-side curtain. It keeps casual visitors out, but it does not encrypt anything or protect the Firebase database. The credentials are baked into the browser bundle, so anyone who opens dev tools can find them.

Set your own values in `.env.local` for local development and in Vercel for the live site:

```dotenv
VITE_SITE_USERNAME=your-username
VITE_SITE_PASSWORD=your-password
```

If you leave them unset, the defaults are:

```text
username: root
password: root
```

> Use a password you do not use anywhere else. It is visible in the deployed JavaScript bundle, so treat it as a door sign, not a lock.

---

## 5. Connect Firebase (free, shared between both phones)

The site is already wired for Firebase. Without configuration it runs local-only. With the Firebase values, the lighthouse, chat, letters, photos, tic-tac-toe board, Truth-or-Dare draw, and call link are stored in Firebase and shared, and the new-activity inbox watches them for each phone.

> This setup deliberately does **not** use Firebase Authentication. To make the database accessible without login, the rules in §5.4 allow public read/write under `deux-au-lac`. Anyone who gets the database URL can read or change the lake. Keep the deployment URL private.

### 5.1 Create the project and database

1. Open <https://console.firebase.google.com> → **Add project**.
2. Give it a private name (for example `deux-au-lac`). Google Analytics is not needed.
3. In the left menu, open **Build → Realtime Database → Create Database**.
4. Pick the region closest to you (Singapore `asia-southeast1` is a good choice for the Philippines and India).
5. Choose **Start in locked mode** for now. You will replace the rules in §5.4.

### 5.2 Leave Authentication disabled

The app does not use Firebase Authentication. You do not need to enable Email/Password, Anonymous, or any other sign-in method.

### 5.3 Copy the web config

1. Open **Project settings** (gear icon) → **General**.
2. Scroll to **Your apps** → **Web** (`</>`).
3. Register the app (nickname `deux-au-lac`) and copy the `firebaseConfig` values.

Create `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Then fill in the site gate and the Firebase values:

```dotenv
VITE_SITE_USERNAME=your-username
VITE_SITE_PASSWORD=your-password

VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=deux-au-lac.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://deux-au-lac-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=deux-au-lac
VITE_FIREBASE_STORAGE_BUCKET=deux-au-lac.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef123456
```

`VITE_FIREBASE_DATABASE_URL` is the important Firebase value; copy the exact URL shown at the top of the Realtime Database page.

Restart the dev server:

```bash
npm run dev
```

The room header should now say **shared** instead of **this device**.

### 5.4 Make the database rules public for this app

The repository includes `database.rules.json`:

```json
{
  "rules": {
    "deux-au-lac": {
      ".read": true,
      ".write": true
    }
  }
}
```

Paste it into **Realtime Database → Rules → Publish**. Or, with the Firebase CLI:

```bash
npx firebase-tools login
npx firebase-tools deploy --only database
```

What these rules do:

- They allow anyone, signed in or not, to read and write everything under `deux-au-lac`.
- Everything outside `deux-au-lac` remains denied.
- This is required because the app does not use Firebase Authentication.
- Anyone with the database URL can bypass the site gate and read/write the lake directly. The database URL is in the deployed JavaScript bundle.

> Keep the deployment URL private. If the link leaks, the data is effectively public. Do not store sensitive photos or documents here.

### 5.5 Add the same variables to Vercel

1. Vercel → your project → **Settings → Environment Variables**.
2. Add `VITE_SITE_USERNAME`, `VITE_SITE_PASSWORD`, and every `VITE_FIREBASE_*` value from `.env.local`.
3. Apply them to **Production**, **Preview**, and **Development**.
4. Redeploy (or push a commit). Vite bakes these values into the build, so changing them requires a new deploy.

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
| Truth or Dare | ✅ shared draw, both phones flip together | ✅ last card |
| New-activity inbox | watches every shared node | ✅ seen timestamps + waiting list |
| Jitsi call link | ✅ same room on both phones | ✅ |
| Tic-tac-toe vs. the lake | local AI game | ✅ separate AI board |

### Photo cache behavior

- A chosen photo is downscaled in the browser to a **1000px JPEG**, usually under ~400 KB as a base64 data URL.
- The base64 is written to **IndexedDB** (`deux-au-lac-cache-v1` → `media`) before anything is sent to Firebase.
- On the next visit, photos are read from IndexedDB immediately. Firebase is only asked for photos this device has never seen.
- Memories metadata stays in `localStorage`, stripped of image data, so the JSON stays tiny.
- Old versions stored full base64 photos inside `localStorage`. On first load those are automatically moved into IndexedDB and removed from localStorage.
- The shelf is soft-capped at **24 photos** to stay comfortably inside the Firebase Spark free tier (1 GB storage, 10 GB/month download).

### Privacy note

- The site gate is client-side only. `VITE_SITE_USERNAME` and `VITE_SITE_PASSWORD` are visible in the browser bundle.
- The Firebase database rules are public under `deux-au-lac`. The database URL is visible in the bundle.
- The deployment URL is the only real privacy boundary. Keep it unlisted.
- The local cache is not encrypted. A person with access to an unlocked device can read cached photos and messages.
- Keep periodic exports of the Realtime Database if the data matters to you.
- If you later want real account protection, the `secure-auth-backup` branch in this repository contains a Firebase Email/Password version with UID-locked rules.

---

## 7. Troubleshooting

| Symptom | Fix |
|---------|-----|
| **Blank page / 404 on refresh** | Ensure `vite.config.js` has `base: "./"` (it does). Vercel serves SPAs correctly by default. |
| **Fonts not loading** | Fonts are self-hosted via Fontsource; they’re bundled. Check the Network tab for 404s on `.woff2` files. |
| **Rooms say “this device” instead of “shared”** | The `VITE_FIREBASE_*` variables are missing from the build. Add them in Vercel and redeploy. |
| **Lighthouse never lights on the other phone** | Check that `VITE_FIREBASE_DATABASE_URL` is the exact URL from the console and that the public rules in §5.4 are published. |
| **Photos show “developing…” forever** | The photo node is still uploading, or the database rules block reads. Check the browser console and the Realtime Database → Data tab. |
| **Console shows `PERMISSION_DENIED`** | The rules were not published, or they do not allow `deux-au-lac`. Publish the rules in §5.4. |
| **Anyone with the link can read the data** | Expected with public rules. Keep the URL private, or switch to the secure branch for real account protection. |
| **Custom domain shows “Invalid SSL”** | Wait 10–15 min after DNS propagates; Vercel provisions Let’s Encrypt automatically. |
| **Build fails with “out of memory”** | The build is small (~416 kB JS / ~131 kB gzip). If it happens, add `NODE_OPTIONS=--max-old-space-size=4096` in Vercel build env. |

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
