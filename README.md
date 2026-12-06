# Rounders HQ Tracker

Production command center for **Rounders: A History of Baseball in America** — styled with the official Rounders Brand Style Guide (`#2B3568` Heritage Navy, `#F4C542` Vintage Gold, `#F2F1EC` Chalk Off-White, `#C83E37` Baseball Seam Red).

## Included Features
- **Dugout HQ**: Overview command center & stage distribution.
- **Editorial Calendar**: Table & Kanban views + Audience Ideas promoter.
- **Revival & Clip Queue**: Back-catalog revival list + OpusClip `<= 60s` guardrail & approval gate.
- **Sponsors & Ad Reads + Rate Card Call Calculator**: Pre-loaded with your exact `Rounders Show Rate Card.pdf` packages, CPM download scaling, Newsletter Banner add-ons, multi-month discounts, 1-click proposal copy, and Save-to-Sponsor.
- **Guest Pipeline**: Guest stages + Podcast Guest Release Form tracker.
- **Social & Analytics**: Live pull for **YouTube** (`@RoundersPodcast`), **TikTok** (`@rounderspodcast`), and **Substack RSS** (zero API keys required), plus optional Meta Graph API for Instagram/Facebook and weekly Monday 8:00 AM PT scheduled pull.
- **Live Two-Way Google Sheets Sync**: Reads & writes directly to `Rounders Podcast - Editorial Calendar & Revival Tracker` (`1zFmSGRDG1JUHSoqAzy8nXiJS_kCplmR68D8wQNkL-h4`).

---

## Deploy to Netlify (Recommended — 3 Steps)
1. Push this folder to a GitHub repo, then in **Netlify → Add new site → Import an existing project**, select the repo.
   - Netlify automatically reads `netlify.toml` (`publish = "public"`, `functions = "netlify/functions"`, `/api/*` redirects, and the Monday 8:00 AM PT scheduled function).
2. In **Site configuration → Environment variables**, add:
   - `GOOGLE_SHEET_ID` = `1zFmSGRDG1JUHSoqAzy8nXiJS_kCplmR68D8wQNkL-h4`
   - `GOOGLE_SERVICE_ACCOUNT_JSON` = single-line JSON of a Google Cloud Service Account key (with Google Sheets API enabled)
   - *(Optional)* `YOUTUBE_API_KEY` and `META_ACCESS_TOKEN` for deeper YouTube & Instagram/Facebook insights
3. Share your Google Sheet (`1zFmSGRDG1JUHSoqAzy8nXiJS_kCplmR68D8wQNkL-h4`) as **Editor** with your service account's `client_email`, then trigger a redeploy.

*(Also compatible with Vercel via `vercel.json` or any Node.js host via `npm start`.)*

## Run Locally
```bash
npm install
cp .env.example .env
npm start
```
