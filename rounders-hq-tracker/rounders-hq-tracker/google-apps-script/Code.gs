/**
 * Rounders HQ Tracker — Google Apps Script Two-Way Sync Bridge
 * Paste this into Extensions -> Apps Script inside your
 * "Rounders Podcast - Editorial Calendar & Revival Tracker" Google Sheet,
 * then Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 */

function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var payload = {
    ok: true,
    syncedAt: new Date().toISOString(),
    episodes: readTab_(ss, 'Editorial Calendar', function (r, i) {
      return {
        id: 'sheet-ep-' + (i + 1),
        epNum: str_(r[0]),
        targetDate: fmtDate_(r[1]),
        series: str_(r[2]) || 'Narrative Deep-Dive',
        title: str_(r[3]),
        hook: str_(r[4]),
        status: str_(r[5]) || 'Pitched',
        slug: str_(r[6]),
        youtubeUrl: str_(r[7]),
        substackUrl: str_(r[8]),
        notes: str_(r[9])
      };
    }),
    revivals: readTab_(ss, 'Back-Catalog Revival', function (r, i) {
      return {
        id: 'sheet-rev-' + (i + 1),
        publishedDate: fmtDate_(r[0]),
        videoId: str_(r[1]),
        duration: str_(r[2]),
        title: str_(r[3]),
        url: str_(r[4]),
        series: str_(r[5]),
        opusProjectId: str_(r[6]),
        status: str_(r[7]) || 'Queued',
        substackNote: str_(r[8])
      };
    }),
    clips: readTab_(ss, 'Clip Queue', function (r, i) {
      return {
        id: 'sheet-clip-' + (i + 1),
        sourceEpisode: str_(r[0]),
        opusProjectId: str_(r[1]),
        clipId: str_(r[2]),
        clipTitle: str_(r[3]),
        durationSec: Number(r[4] || 0),
        viralityScore: Number(r[5] || 0),
        caption: str_(r[6]),
        targetSchedule: str_(r[7]),
        status: str_(r[8]) || 'Pending Submission'
      };
    })
  };
  return jsonOut_(payload);
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var updatedCells = 0;

    if (Array.isArray(body.episodes)) {
      updatedCells += writeTab_(
        ss,
        'Editorial Calendar',
        ['Ep #', 'Target Date', 'Series', 'Working Title', 'Hook / Story Angle', 'Status', 'Slug', 'YouTube URL', 'Substack URL', 'Notes'],
        body.episodes.map(function (ep) {
          return [
            ep.epNum || '', ep.targetDate || '', ep.series || '', ep.title || '', ep.hook || '',
            ep.status || '', ep.slug || '', ep.youtubeUrl || '', ep.substackUrl || '', ep.notes || ''
          ];
        })
      );
    }

    if (Array.isArray(body.revivals)) {
      updatedCells += writeTab_(
        ss,
        'Back-Catalog Revival',
        ['Published Date', 'YouTube Video ID', 'Duration', 'Title', 'YouTube URL', 'Series / Theme', 'OpusClip Project ID', 'Revival Status', 'Substack Throwback Note'],
        body.revivals.map(function (r) {
          return [
            r.publishedDate || '', r.videoId || '', r.duration || '', r.title || '', r.url || '',
            r.series || '', r.opusProjectId || '', r.status || '', r.substackNote || ''
          ];
        })
      );
    }

    if (Array.isArray(body.clips)) {
      updatedCells += writeTab_(
        ss,
        'Clip Queue',
        ['Source Episode', 'OpusClip Project ID', 'Clip ID', 'Clip Title', 'Duration (s)', 'Virality Score', 'Draft Caption & Hashtags', 'Target Schedule', 'Approval Status'],
        body.clips.map(function (c) {
          return [
            c.sourceEpisode || '', c.opusProjectId || '', c.clipId || '', c.clipTitle || '',
            c.durationSec !== undefined ? c.durationSec : '', c.viralityScore !== undefined ? c.viralityScore : '',
            c.caption || '', c.targetSchedule || '', c.status || ''
          ];
        })
      );
    }

    return jsonOut_({ ok: true, updatedCells: updatedCells, syncedAt: new Date().toISOString() });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function readTab_(ss, name, mapper) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row.some(function (v) { return v !== '' && v !== null && v !== undefined; })) {
      out.push(mapper(row, out.length));
    }
  }
  return out;
}

function writeTab_(ss, name, headers, rows) {
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.clearContents();
  var all = [headers].concat(rows);
  sheet.getRange(1, 1, all.length, headers.length).setValues(all);
  return all.length * headers.length;
}

function str_(v) {
  return v === null || v === undefined ? '' : String(v).trim();
}

function fmtDate_(v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return str_(v);
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
