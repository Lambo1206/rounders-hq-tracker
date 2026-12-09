#!/usr/bin/env python3
"""
Rounders HQ — Weekly Social & Analytics Pull Script
Pulls live YouTube channel statistics (via YouTube Data API v3) and
Substack RSS publishing cadence, then appends a weekly snapshot to
/home/antigravity/rounders-hq-tracker/data/analytics_history.json.
"""

import datetime
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

CHANNEL_ID = "UC63naI2I0FnjJ_RAxnbT1Jw"  # @RoundersPodcast
SUBSTACK_FEED_URL = "https://rounders.substack.com/feed"

BASE_DIR = Path("/home/antigravity/rounders-hq-tracker")
DATA_DIR = BASE_DIR / "data"
HISTORY_FILE = DATA_DIR / "analytics_history.json"


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "RoundersHQ/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def pull_youtube_stats(api_key: str) -> dict:
    if not api_key:
        return {
            "status": "missing_api_key",
            "message": "Set YOUTUBE_API_KEY to enable automated YouTube stats pull.",
        }
    try:
        params = urllib.parse.urlencode(
            {
                "part": "statistics,snippet,contentDetails",
                "id": CHANNEL_ID,
                "key": api_key,
            }
        )
        url = f"https://www.googleapis.com/youtube/v3/channels?{params}"
        data = fetch_json(url)
        items = data.get("items", [])
        if not items:
            return {"status": "error", "message": f"Channel {CHANNEL_ID} not found."}

        item = items[0]
        stats = item.get("statistics", {})
        result = {
            "status": "ok",
            "channelTitle": item.get("snippet", {}).get("title", "RoundersPodcast"),
            "subscribers": int(stats.get("subscriberCount", 0)),
            "totalViews": int(stats.get("viewCount", 0)),
            "videoCount": int(stats.get("videoCount", 0)),
            "recentVideos": [],
        }

        # Pull latest 5 uploads to track recent view velocity
        uploads_id = (
            item.get("contentDetails", {})
            .get("relatedPlaylists", {})
            .get("uploads")
        )
        if uploads_id:
            pl_params = urllib.parse.urlencode(
                {
                    "part": "snippet",
                    "playlistId": uploads_id,
                    "maxResults": 5,
                    "key": api_key,
                }
            )
            pl_data = fetch_json(
                f"https://www.googleapis.com/youtube/v3/playlistItems?{pl_params}"
            )
            vid_ids = [
                it["snippet"]["resourceId"]["videoId"]
                for it in pl_data.get("items", [])
                if it.get("snippet", {}).get("resourceId", {}).get("videoId")
            ]
            if vid_ids:
                v_params = urllib.parse.urlencode(
                    {
                        "part": "statistics,snippet",
                        "id": ",".join(vid_ids),
                        "key": api_key,
                    }
                )
                v_data = fetch_json(
                    f"https://www.googleapis.com/youtube/v3/videos?{v_params}"
                )
                for v in v_data.get("items", []):
                    result["recentVideos"].append(
                        {
                            "videoId": v["id"],
                            "title": v["snippet"]["title"],
                            "publishedAt": v["snippet"]["publishedAt"][:10],
                            "views": int(v["statistics"].get("viewCount", 0)),
                            "likes": int(v["statistics"].get("likeCount", 0)),
                        }
                    )
        return result
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")[:300]
        return {"status": "error", "message": f"HTTP {e.code}: {body}"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


def pull_substack_rss() -> dict:
    try:
        req = urllib.request.Request(
            SUBSTACK_FEED_URL, headers={"User-Agent": "RoundersHQ/1.0"}
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        items = root.findall("./channel/item")
        latest = []
        for it in items[:5]:
            latest.append(
                {
                    "title": (it.findtext("title") or "").strip(),
                    "pubDate": (it.findtext("pubDate") or "").strip(),
                    "link": (it.findtext("link") or "").strip(),
                }
            )
        return {
            "status": "ok",
            "recentPostsCount": len(items),
            "latestPosts": latest,
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}


def load_history() -> dict:
    if HISTORY_FILE.exists():
        try:
            return json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"snapshots": []}


def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    today = datetime.date.today().isoformat()
    api_key = os.environ.get("YOUTUBE_API_KEY", "").strip()

    yt = pull_youtube_stats(api_key)
    sub = pull_substack_rss()

    history = load_history()
    prev = history["snapshots"][-1] if history["snapshots"] else None

    yt_subs = yt.get("subscribers") if yt.get("status") == "ok" else None
    yt_views = yt.get("totalViews") if yt.get("status") == "ok" else None
    yt_subs_delta = None
    yt_views_delta = None

    if prev and yt_subs is not None and prev.get("youtube", {}).get("subscribers") is not None:
        yt_subs_delta = yt_subs - prev["youtube"]["subscribers"]
    if prev and yt_views is not None and prev.get("youtube", {}).get("totalViews") is not None:
        yt_views_delta = yt_views - prev["youtube"]["totalViews"]

    snapshot = {
        "date": today,
        "youtube": yt,
        "youtubeDelta": {
            "subscribers": yt_subs_delta,
            "totalViews": yt_views_delta,
        },
        "substackRss": sub,
        "manual": {
            "tiktokFollowers": None,
            "instagramFollowers": None,
            "facebookFollowers": None,
            "substackSubscribers": None,
        },
    }

    # Replace today's snapshot if already run today, else append
    if history["snapshots"] and history["snapshots"][-1].get("date") == today:
        history["snapshots"][-1] = snapshot
    else:
        history["snapshots"].append(snapshot)

    HISTORY_FILE.write_text(json.dumps(history, indent=2), encoding="utf-8")
    print(json.dumps(snapshot, indent=2))


if __name__ == "__main__":
    main()
