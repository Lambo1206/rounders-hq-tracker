const express = require('express');
const path = require('path');
const fs = require('fs');

// Load .env if present (no dotenv package needed)
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

const analyticsHandler = require('./api/analytics');
const sheetsHandler = require('./api/sheets');

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    sheetsConfigured: Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON),
    youtubeApiConfigured: Boolean(process.env.YOUTUBE_API_KEY),
    metaApiConfigured: Boolean(process.env.META_ACCESS_TOKEN)
  });
});

app.get('/api/analytics', analyticsHandler);
app.get('/api/sheets', sheetsHandler);
app.post('/api/sheets', sheetsHandler);

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Rounders HQ Tracker running on http://localhost:${PORT}`);
});
