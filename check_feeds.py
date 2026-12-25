"""Run: python check_feeds.py  (no Supabase keys needed)"""
from backend.feeds import FEEDS
from backend.services.rss import fetch

for name, url in FEEDS.items():
    try:
        items = fetch(name, url)
        print(f"OK   {name}: {len(items)} posts", "| " + items[0]["title"] if items else "")
    except Exception as e:
        print(f"FAIL {name}: {e}")
