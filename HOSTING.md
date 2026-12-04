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

## 4. Connect Firebase (free, shared between both phones)

The site is already wired for Firebase. Without configuration it runs local-only.
With Firebase plus the two account UIDs, the lighthouse, chat, letters, photos,
tic-tac-toe board, and call link are shared — and only those two accounts can
read or write the database.

> Do this before sharing the live URL. Until the rules in §4.5 are published, a
> new database in test mode may be open to anyone who has its URL.

### 4.1 Create the project and database

1. Open <https://console.firebase.google.com> → **Add project**.
2. Give it a private name (for example `deux-au-lac`). Google Analytics is not needed.
3. In the left menu, open **Build → Realtime Database → Create Database**.
4. Pick the region closest to you (Singapore `asia-southeast1` is a good choice for the Philippines and India).
5. Choose **Start in test mode** for now. You will replace the rules in §4.5.

### 4.2 Enable Email/Password sign-in

1. Open **Build → Authentication → Get started**.
2. Open the **Sign-in method** tab.
3. Enable **Email/Password** and save.
4. Leave **Anonymous** disabled. The lake no longer uses anonymous sign-in.

### 4.3 Create the two accounts and copy their UIDs

1. Open **Authentication → Users → Add user**.
2. Add one email and password for each of you. Use inboxes you control; the email is only the login name and does not need to appear on the site.
3. After each user appears in the list, copy its **UID** (a long string such as `a1B2c3D4e5F6g7H8i9J0k1L2m3N4`).
4. Keep both UIDs. They go in two places: `VITE_ALLOWED_UIDS` and `database.rules.json`.

> Both accounts have full access to the shared lake. The Sophie/Sairam picker is
> an identity choice, not a second permission level. Anyone who has one account's
> email and password can enter as either person.

### 4.4 Copy the web config and allowlist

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
VITE_ALLOWED_UIDS=PASTE_SOPHIE_UID,PASTE_SAIRAM_UID
```

`VITE_FIREBASE_DATABASE_URL` is the important Firebase value; copy the exact URL
shown at the top of the Realtime Database page.

`VITE_ALLOWED_UIDS` is the allowlist. If it is empty, the app deliberately stays
local-only even when the rest of the Firebase config is present.

Restart the dev server:

```bash
npm run dev
```

After you sign in, the room header should say **shared**. The gate now asks for
**Email** and **Password** instead of the local preview username.

### 4.5 Lock the database to your two UIDs

The repository includes `database.rules.json`:

```json
{
  "rules": {
    "deux-au-lac": {
      ".read": "auth != null && (auth.uid === 'REPLACE_WITH_SOPHIE_UID' || auth.uid === 'REPLACE_WITH_SAIRAM_UID')",
      ".write": "auth != null && (auth.uid === 'REPLACE_WITH_SOPHIE_UID' || auth.uid === 'REPLACE_WITH_SAIRAM_UID')"
    }
  }
}
```

Replace both placeholders with the real UIDs from §4.3, then paste the file into
**Realtime Database → Rules → Publish**. Or, with the Firebase CLI:

```bash
npx firebase-tools login
npx firebase-tools deploy --only database
```

What these rules enforce:

- Everything lives under `deux-au-lac`; nothing outside that path is readable or writable.
- A request must come from a signed-in Firebase user whose UID is in the list.
- Everyone else is denied, even with the database URL and web config. Those values are not secrets.
- The rules allowlist and `VITE_ALLOWED_UIDS` are two halves of the same lock. If they disagree, sign-in succeeds but the lake cannot read or write, and the console shows `PERMISSION_DENIED`.

### 4.6 Add the same variables to Vercel

1. Vercel → your project → **Settings → Environment Variables**.
2. Add each `VITE_FIREBASE_*` variable **and** `VITE_ALLOWED_UIDS` from `.env.local`.
3. Apply them to **Production**, **Preview**, and **Development**.
4. Redeploy (or push a commit). Vite bakes these values into the build, so changing them requires a new deploy.

---

## 5. The gate, sessions, and what "private" means

- **Firebase configured:** the front gate is a real Firebase Email/Password login. A successful sign-in is accepted only when the account's UID is in `VITE_ALLOWED_UIDS`; the database rules independently enforce the same list.
- **No Firebase config:** the gate keeps the local `root` / `root` preview and everything stays in this browser. That mode is for development, not for a public URL.
- **Sessions:** Firebase uses `browserSessionPersistence`, matching the old per-tab behavior. Closing the browser ends the session; reopening asks you to sign in again.
- **Lock this device:** signs out of Firebase, clears the local session marker, and returns to the email gate. The local photo cache stays on the device; use the browser's “clear site data” if you want it gone.
- **Identity:** after sign-in you still choose Sophie or Sairam. That choice is stored in `localStorage` and can be changed from the top of the map.
- **Use strong, unique passwords.** There is no shared “site password” anymore; the lake is only as private as the two Firebase account passwords.
- **The web config is public by design.** `apiKey`, `authDomain`, and `databaseURL` identify the project; they do not grant access. Never put a service-account key or admin credential in a frontend build.
- **`.env.local` stays out of git.** The repository's `.gitignore` excludes `.env.*` except `.env.example`.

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

The Firebase web config is visible in the browser bundle. That is expected:
security is enforced by Firebase Authentication and the UID allowlist in
`database.rules.json`, not by hiding the config. UIDs are identifiers, not
passwords; knowing an allowed UID does not let anyone sign in as that account.
Keep `.env.local` private and publish the rules before sharing the URL.

The local cache is not encrypted. A person with access to an unlocked device can
read cached photos and messages from that browser; locking the site does not
erase them. Use the browser's “clear site data” option when handing a device to
someone else.

---

## 7. Troubleshooting

| Symptom | Fix |
|---------|-----|
| **Blank page / 404 on refresh** | Ensure `vite.config.js` has `base: "./"` (it does). Vercel serves SPAs correctly by default. |
| **Fonts not loading** | Fonts are self-hosted via Fontsource; they’re bundled. Check the Network tab for 404s on `.woff2` files. |
| **Rooms say “this device” instead of “shared”** | Either the `VITE_FIREBASE_*` variables or `VITE_ALLOWED_UIDS` is missing from the build. Add both in Vercel and redeploy. |
| **“That account isn't on the list for this lake”** | The signed-in UID is not in `VITE_ALLOWED_UIDS`. Copy the UID from Authentication → Users, add it to the variable, and redeploy. |
| **Forgot the password** | Firebase console → Authentication → Users → open the account menu → **Reset password**, or set a new password there. |
| **“Email/password sign-in isn't turned on”** | Enable the Email/Password provider in Authentication → Sign-in method (§4.2). |
| **Console shows `PERMISSION_DENIED`** | The UID list in the published rules does not match `VITE_ALLOWED_UIDS`, or the rules were never published (§4.5). |
| **Lighthouse never lights on the other phone** | Check that Email/Password sign-in is enabled (§4.2), both UIDs are in `VITE_ALLOWED_UIDS`, the rules are published (§4.5), and `VITE_FIREBASE_DATABASE_URL` is the exact URL from the console. |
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