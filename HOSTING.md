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
git branch -M main
git push -u origin main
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

> **Note**: This is still a client-side gate, not real authentication. Anyone with the URL and dev-tools can see the credentials. Keep the link private (unlisted), or add a real backend (see §6).

---

## 5. Environment variables (none required)

The build uses `base: "./"` so it works at any path. No `VITE_` variables are needed.

If you later add a backend (Firebase/Supabase), add their keys in **Settings → Environment Variables** and redeploy.

---

## 6. Real two-phone sync (optional, still free)

Today the lighthouse, chat, letters, and photos sync only across **tabs in the same browser** via `localStorage` + `storage` events.

To sync across **two different phones**, connect a free backend:

| Backend | Free tier | Good for |
|---------|-----------|----------|
| **Firebase Realtime Database** (Spark) | 1 GB storage, 10 GB/month download | Tiny JSON sync (beacon, chat, letters) |
| **Supabase** (Free) | 500 MB Postgres, 1 GB files, 2 GB bandwidth | Structured data + auth + storage for photos |

### Quick Firebase sketch

1. Create a Firebase project → **Realtime Database** → **Start in test mode**
2. Copy the config (apiKey, authDomain, databaseURL, projectId, …)
3. Add to Vercel **Environment Variables** (prefixed `VITE_`)
4. In `src/beacon.js`, replace the `localStorage` read/write with:

```js
import { initializeApp } from "firebase/app";
import { getDatabase, ref, onValue, set, update } from "firebase/database";

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
});
const db = getDatabase(app);

function listen(fn) {
  const beaconRef = ref(db, "beacon");
  onValue(beaconRef, (snap) => fn(snap.val() || emptyLights()));
}

function write(lights) {
  update(ref(db, "beacon"), { lights });
}
```

5. Do the same for chat/letters/photos if desired.

> The current code already isolates the sync layer in `beacon.js`; swapping the storage adapter is a few dozen lines.

---

## 7. Troubleshooting

| Symptom | Fix |
|---------|-----|
| **Blank page / 404 on refresh** | Ensure `vite.config.js` has `base: "./"` (it does). Vercel serves SPAs correctly by default. |
| **Fonts not loading** | Fonts are self-hosted via Fontsource; they’re bundled. Check the Network tab for 404s on `.woff2` files. |
| **Lighthouse never lights on the other phone** | You’re using `localStorage` only. Add Firebase/Supabase per §6. |
| **Custom domain shows “Invalid SSL”** | Wait 10–15 min after DNS propagates; Vercel provisions Let’s Encrypt automatically. |
| **Build fails with “out of memory”** | The build is tiny (~170 kB JS). If it happens, add `NODE_OPTIONS=--max-old-space-size=4096` in Vercel build env. |

---

## 8. Updating the site

```bash
# Make changes locally
npm run build   # optional local check
git add .
git commit -m "Describe the change"
git push        # Vercel auto-deploys
```

Every push to `main` triggers a new production deploy. Preview deploys are created for pull requests automatically.

---

## 9. Costs

| Item | Cost |
|------|------|
| Vercel Hobby plan | $0/month (unlimited personal projects, 100 GB bandwidth) |
| Custom domain | ~$10–15/year at your registrar (Vercel doesn’t charge) |
| Firebase Spark / Supabase Free | $0/month |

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