import html
import re
from datetime import datetime, timezone

import feedparser
import httpx


def parse(source, content):
    items = []
    for e in feedparser.parse(content).entries[:20]:
        when = e.get("published_parsed") or e.get("updated_parsed")
        link = e.get("link", "")
        if not when or not link.startswith("http"):
            continue
        text = html.unescape(re.sub(r"<[^>]+>", " ", e.get("summary", "")))
        text = " ".join(text.split())
        items.append({
            "source": source,
            "title": html.unescape(e.get("title", "Untitled")),
            "link": link,
            "summary": text[:200] + ("…" if len(text) > 200 else ""),
            "published_at": datetime(*when[:6], tzinfo=timezone.utc).isoformat(),
        })
    return items


def fetch(source, url):
    r = httpx.get(url, timeout=8, follow_redirects=True,
                  headers={"User-Agent": "BYOF feed reader"})
    r.raise_for_status()
    return parse(source, r.content)
