# Rounders HQ Tracker

Production command center for **Rounders: A History of Baseball in America** — styled with the official Rounders Brand Style Guide (`#2B3568` Heritage Navy, `#F4C542` Vintage Gold, `#F2F1EC` Chalk Off-White, `#C83E37` Baseball Seam Red).

## Deploy to Netlify + Free Live Google Sheets Sync (3 Steps)

### Step 1: Set Up the Free Google Apps Script Bridge (60 seconds)
1. Open your **Rounders Podcast - Editorial Calendar & Revival Tracker** Google Sheet.
2. Click **Extensions → Apps Script**.
3. Delete any starter code, paste the contents of `google-apps-script/Code.gs`, and click **Save**.
4. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, authorize when prompted, and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).

### Step 2: Push to GitHub & Import to Netlify
1. Upload the files inside `rounders-hq-tracker/` to a GitHub repo (so `netlify.toml` and `package.json` are at the repo root).
2. In **Netlify → Add new site → Import an existing project**, pick your repo (Netlify auto-detects `netlify.toml`).

### Step 3: Add One Environment Variable in Netlify
1. In **Site configuration → Environment variables**, add:
   - `GOOGLE_APPS_SCRIPT_URL` = *(the Web App URL you copied in Step 1)*
   - *(Optional)* `META_ACCESS_TOKEN` for Instagram & Facebook auto-pull
2. Trigger a deploy — **↓ Pull Sheet**, **↑ Push Sheet**, **↻ Pull Live Stats** (YouTube + TikTok + Substack RSS), and the **Monday 8:00 AM PT** weekly scheduled pull are all live!

