/**
 * Live Two-Way Google Sheets Sync API (/api/sheets)
 *
 * Primary (Zero Google Cloud, 100% Free):
 *   Set GOOGLE_APPS_SCRIPT_URL to your deployed Google Apps Script Web App URL.
 *
 * Optional Fallback:
 *   Set GOOGLE_SERVICE_ACCOUNT_JSON + GOOGLE_SHEET_ID for Google Sheets API v4.
 */

const crypto = require('crypto');

const DEFAULT_SHEET_ID = '1zFmSGRDG1JUHSoqAzy8nXiJS_kCplmR68D8wQNkL-h4';

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claim))}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(unsigned);
  sign.end();
  const signature = sign.sign(sa.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const jwt = `${unsigned}.${signature}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || 'OAuth token error');
  return data.access_token;
}

function getServiceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw || !raw.trim()) return null;
  return JSON.parse(raw);
}

async function handleViaAppsScript(scriptUrl, req, res) {
  if (req.method === 'GET') {
    const r = await fetch(scriptUrl, { method: 'GET', redirect: 'follow' });
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('Apps Script did not return valid JSON. Check Web App access is set to "Anyone".'); }
    if (!r.ok || data.ok === false) throw new Error(data.error || `Apps Script HTTP ${r.status}`);
    return res.status(200).json({ configured: true, mode: 'apps_script', ...data });
  }
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const r = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      redirect: 'follow'
    });
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('Apps Script did not return valid JSON on POST.'); }
    if (!r.ok || data.ok === false) throw new Error(data.error || `Apps Script HTTP ${r.status}`);
    return res.status(200).json({ configured: true, mode: 'apps_script', ...data });
  }
  return res.status(405).json({ error: 'Method not allowed' });
}

async function readSheetV4(sheetId, token) {
  const ranges = ["'Editorial Calendar'!A1:J200", "'Back-Catalog Revival'!A1:I200", "'Clip Queue'!A1:I200"];
  const qs = ranges.map(r => `ranges=${encodeURIComponent(r)}`).join('&');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchGet?${qs}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Sheets batchGet failed');

  const [edVals, revVals, clipVals] = (data.valueRanges || []).map(v => v.values || []);
  const episodes = edVals.slice(1).filter(r => r.some(Boolean)).map((r, i) => ({
    id: `sheet-ep-${i + 1}`, epNum: r[0] || '', targetDate: r[1] || '', series: r[2] || 'Narrative Deep-Dive',
    title: r[3] || '', hook: r[4] || '', status: r[5] || 'Pitched', slug: r[6] || '',
    youtubeUrl: r[7] || '', substackUrl: r[8] || '', notes: r[9] || ''
  }));
  const revivals = revVals.slice(1).filter(r => r.some(Boolean)).map((r, i) => ({
    id: `sheet-rev-${i + 1}`, publishedDate: r[0] || '', videoId: r[1] || '', duration: r[2] || '',
    title: r[3] || '', url: r[4] || '', series: r[5] || '', opusProjectId: r[6] || '',
    status: r[7] || 'Queued', substackNote: r[8] || ''
  }));
  const clips = clipVals.slice(1).filter(r => r.some(Boolean)).map((r, i) => ({
    id: `sheet-clip-${i + 1}`, sourceEpisode: r[0] || '', opusProjectId: r[1] || '', clipId: r[2] || '',
    clipTitle: r[3] || '', durationSec: Number(r[4] || 0), viralityScore: Number(r[5] || 0),
    caption: r[6] || '', targetSchedule: r[7] || '', status: r[8] || 'Pending Submission'
  }));
  return { episodes, revivals, clips };
}

async function writeSheetV4(sheetId, token, payload) {
  const data = [];
  if (Array.isArray(payload.episodes)) {
    data.push({
      range: "'Editorial Calendar'!A1:J200",
      values: [
        ['Ep #', 'Target Date', 'Series', 'Working Title', 'Hook / Story Angle', 'Status', 'Slug', 'YouTube URL', 'Substack URL', 'Notes'],
        ...payload.episodes.map(e => [e.epNum || '', e.targetDate || '', e.series || '', e.title || '', e.hook || '', e.status || '', e.slug || '', e.youtubeUrl || '', e.substackUrl || '', e.notes || ''])
      ]
    });
  }
  if (Array.isArray(payload.revivals)) {
    data.push({
      range: "'Back-Catalog Revival'!A1:I200",
      values: [
        ['Published Date', 'YouTube Video ID', 'Duration', 'Title', 'YouTube URL', 'Series / Theme', 'OpusClip Project ID', 'Revival Status', 'Substack Throwback Note'],
        ...payload.revivals.map(r => [r.publishedDate || '', r.videoId || '', r.duration || '', r.title || '', r.url || '', r.series || '', r.opusProjectId || '', r.status || '', r.substackNote || ''])
      ]
    });
  }
  if (Array.isArray(payload.clips)) {
    data.push({
      range: "'Clip Queue'!A1:I200",
      values: [
        ['Source Episode', 'OpusClip Project ID', 'Clip ID', 'Clip Title', 'Duration (s)', 'Virality Score', 'Draft Caption & Hashtags', 'Target Schedule', 'Approval Status'],
        ...payload.clips.map(c => [c.sourceEpisode || '', c.opusProjectId || '', c.clipId || '', c.clipTitle || '', c.durationSec ?? '', c.viralityScore ?? '', c.caption || '', c.targetSchedule || '', c.status || ''])
      ]
    });
  }
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchUpdate`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data })
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error?.message || 'Sheets batchUpdate failed');
  return result;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  const scriptUrl = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  const sheetId = process.env.GOOGLE_SHEET_ID || DEFAULT_SHEET_ID;

  try {
    if (scriptUrl) {
      return await handleViaAppsScript(scriptUrl, req, res);
    }
    const sa = getServiceAccount();
    if (!sa) {
      return res.status(200).json({
        configured: false,
        sheetId,
        message: 'Set GOOGLE_APPS_SCRIPT_URL in Netlify environment variables (see google-apps-script/Code.gs) to enable free live two-way Google Sheets sync.'
      });
    }
    const token = await getAccessToken(sa);
    if (req.method === 'GET') {
      const sheetData = await readSheetV4(sheetId, token);
      return res.status(200).json({ configured: true, mode: 'service_account', sheetId, syncedAt: new Date().toISOString(), ...sheetData });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const result = await writeSheetV4(sheetId, token, body);
      return res.status(200).json({ configured: true, mode: 'service_account', sheetId, updatedCells: result.totalUpdatedCells || 0, syncedAt: new Date().toISOString() });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ configured: true, error: err.message });
  }
};
