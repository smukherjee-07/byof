import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from fastapi import APIRouter, Header, HTTPException
from backend import db
from backend.feeds import FEEDS
from backend.jobs_sources import JOB_SOURCES
from backend.services.jobs import fetch_company
from backend.services.rss import fetch

router = APIRouter()


def _one_feed(feed):
    name, url = feed
    try:
        items = fetch(name, url)
        if items:
            db.save_news(items)
        return name, len(items)
    except Exception as e:  # one broken source must not stop the rest
        return name, f"failed: {type(e).__name__}"


def _one_job_source(source):
    company, provider, slug = source
    try:
        items = fetch_company(company, provider, slug)
        if items:
            seen_at = datetime.now(timezone.utc).isoformat()
            stamped = [{**item, "last_seen": seen_at} for item in items]
            db.save_listings(stamped)
        return company, len(items)
    except Exception as e:  # keep previously saved rows on failed fetch
        return company, f"failed: {type(e).__name__}"


@router.get("/refresh")
def refresh(authorization: str = Header(default="")):
    secret = os.environ.get("CRON_SECRET")
    if not secret or authorization != f"Bearer {secret}":
        raise HTTPException(401, "Not allowed")
    with ThreadPoolExecutor(max_workers=9) as pool:
        news_results = dict(pool.map(_one_feed, FEEDS.items()))
    with ThreadPoolExecutor(max_workers=6) as pool:
        job_results = dict(pool.map(_one_job_source, JOB_SOURCES))
    return {"news": news_results, "jobs": job_results}
