/**
 * Live Social & Analytics Pull API (/api/analytics)
 * Pulls live YouTube (@RoundersPodcast), TikTok (@rounderspodcast), and Substack RSS
 * with zero API keys required. Optionally enriches with YouTube Data API v3 and Meta Graph API.
 */

const CHANNEL_ID = 'UC63naI2I0FnjJ_RAxnbT1Jw';
const YT_HANDLE = 'RoundersPodcast';
const TIKTOK_HANDLE = 'rounderspodcast';
const SUBSTACK_FEED = 'https://rounders.substack.com/feed';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function parseCompactNumber(str) {
  if (!str) return null;
  const clean = String(str).replace(/,/g, '').trim();
  const m = clean.match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  let num = parseFloat(m[1]);
  const unit = (m[2] || '').toUpperCase();
  if (unit === 'K') num *= 1e3;
  else if (unit === 'M') num *= 1e6;
  else if (unit === 'B') num *= 1e9;
  return Math.round(num);
}

async function pullYouTube() {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (apiKey) {
    try {
      const url = `https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&id=${CHANNEL_ID}&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const stats = data.items?.[0]?.statistics;
        if (stats) {
          return {
            status: 'ok',
            source: 'youtube_api_v3',
            subscribers: Number(stats.subscriberCount || 0),
            totalViews: Number(stats.viewCount || 0),
            videos: Number(stats.videoCount || 0)
          };
        }
      }
    } catch (_) {}
  }

  // Public channel fallback (works with zero API key)
  try {
    const res = await fetch(`https://www.youtube.com/@${YT_HANDLE}/about`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }
    });
    const html = await res.text();
    const subMatch = html.match(/"subscriberCountText":"([^"]+)"/) || html.match(/([\d.,]+[KMB]?\s+subscribers)/i);
    const vidMatch = html.match(/"videoCountText":"([^"]+)"/);
    const viewMatch = html.match(/"viewCountText":"([^"]+)"/);
    return {
      status: 'ok',
      source: 'public_channel',
      subscribers: parseCompactNumber(subMatch?.[1]),
      totalViews: parseCompactNumber(viewMatch?.[1]),
      videos: parseCompactNumber(vidMatch?.[1])
    };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

async function pullTikTok() {
  try {
    const res = await fetch(`https://www.tiktok.com/@${TIKTOK_HANDLE}`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }
    });
    const html = await res.text();
    const followers = html.match(/"followerCount":(\d+)/);
    const hearts = html.match(/"heartCount":(\d+)/);
    const videos = html.match(/"videoCount":(\d+)/);
    if (!followers) return { status: 'unavailable', message: 'Public count not exposed in response' };
    return {
      status: 'ok',
      source: 'public_profile',
      followers: Number(followers[1]),
      likes: hearts ? Number(hearts[1]) : null,
      videos: videos ? Number(videos[1]) : null
    };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

async function pullSubstackRss() {
  try {
    const res = await fetch(SUBSTACK_FEED, { headers: { 'User-Agent': 'RoundersHQ/1.0' } });
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
      const block = m[1];
      const title = (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) || block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
      const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
      const link = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '';
      return { title: title.trim(), pubDate: pubDate.trim(), link: link.trim() };
    });
    return { status: 'ok', source: 'rss', recentPostsCount: items.length, latestPosts: items.slice(0, 5) };
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

async function pullMeta() {
  const token = process.env.META_ACCESS_TOKEN;
  if (!token) {
    return {
      instagram: { status: 'needs_token', message: 'Add META_ACCESS_TOKEN to .env to auto-pull Instagram insights' },
      facebook: { status: 'needs_token', message: 'Add META_ACCESS_TOKEN to .env to auto-pull Facebook Page insights' }
    };
  }
  const igId = process.env.META_IG_BUSINESS_ID || '29830999896515912';
  const fbId = process.env.META_FB_PAGE_ID || '2192752764293513';
  const out = { instagram: {}, facebook: {} };
  try {
    const r = await fetch(`https://graph.facebook.com/v20.0/${igId}?fields=followers_count,media_count&access_token=${encodeURIComponent(token)}`);
    const d = await r.json();
    out.instagram = d.followers_count !== undefined
      ? { status: 'ok', source: 'meta_graph', followers: d.followers_count, mediaCount: d.media_count }
      : { status: 'error', message: d.error?.message || 'IG Graph error' };
  } catch (e) {
    out.instagram = { status: 'error', message: e.message };
  }
  try {
    const r = await fetch(`https://graph.facebook.com/v20.0/${fbId}?fields=followers_count,fan_count&access_token=${encodeURIComponent(token)}`);
    const d = await r.json();
    out.facebook = d.followers_count !== undefined || d.fan_count !== undefined
      ? { status: 'ok', source: 'meta_graph', followers: d.followers_count ?? d.fan_count }
      : { status: 'error', message: d.error?.message || 'FB Graph error' };
  } catch (e) {
    out.facebook = { status: 'error', message: e.message };
  }
  return out;
}

async function pullAllAnalytics() {
  const [youtube, tiktok, substack, meta] = await Promise.all([
    pullYouTube(),
    pullTikTok(),
    pullSubstackRss(),
    pullMeta()
  ]);
  return {
    date: new Date().toISOString().slice(0, 10),
    pulledAt: new Date().toISOString(),
    youtube,
    tiktok,
    substack,
    instagram: meta.instagram,
    facebook: meta.facebook
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  try {
    const payload = await pullAllAnalytics();
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
module.exports.pullAllAnalytics = pullAllAnalytics;
