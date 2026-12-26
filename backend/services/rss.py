import html
import re
from datetime import datetime, timezone

import feedparser
import httpx


def _clean_html(raw):
    if not raw:
        return ""
    text = html.unescape(re.sub(r"<[^>]+>", " ", str(raw)))
    return " ".join(text.split())


def _extract_content_text(entry):
    content_list = entry.get("content") or []
    raw_content = ""
    if content_list and isinstance(content_list[0], dict):
        raw_content = content_list[0].get("value") or ""
    raw_body = raw_content or entry.get("description") or entry.get("summary") or ""
    return _clean_html(raw_body)[:1500]


def parse(source, content):
    items = []
    for e in feedparser.parse(content).entries[:50]:
        link = e.get("link", "")
        if not link.startswith("http"):
            continue
        when = e.get("published_parsed") or e.get("updated_parsed")
        published_at = (
            datetime(*when[:6], tzinfo=timezone.utc).isoformat()
            if when
            else datetime.now(timezone.utc).isoformat()
        )
        summary_text = _clean_html(e.get("summary", ""))
        content_text = _extract_content_text(e)
        items.append({
            "source": source,
            "title": html.unescape(e.get("title", "Untitled")),
            "link": link,
            "summary": summary_text[:200] + ("…" if len(summary_text) > 200 else ""),
            "content_text": content_text,
            "published_at": published_at,
        })
    return items


def fetch(source, url):
    r = httpx.get(url, timeout=8, follow_redirects=True,
                  headers={"User-Agent": "BYOF feed reader"})
    r.raise_for_status()
    return parse(source, r.content)
