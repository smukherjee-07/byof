import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from fastapi import APIRouter, Header, HTTPException
from backend import db
from backend.services.jobs import fetch_company
from backend.services.rss import fetch

router = APIRouter()


def _record_status(source_id, status_text):
    if source_id is None:
        return
    try:
        db.update_source(source_id, {
            "last_fetched_at": datetime.now(timezone.utc).isoformat(),
            "last_status": status_text[:120],
        })
    except Exception:
        # Don't fail the whole refresh if status tracking hiccups.
        pass


def _one_rss_source(source):
    source_id = source.get("id")
    name = source.get("name", "Unknown")
    url = source.get("url_or_slug", "")
    try:
        items = fetch(name, url)
        if items:
            db.save_news(items)
        _record_status(source_id, "ok")
        return name, len(items)
    except Exception as e:  # one broken source must not stop the rest
        status = f"failed: {type(e).__name__}"
        _record_status(source_id, status)
        return name, status


def _one_job_source(source):
    source_id = source.get("id")
    company = source.get("name", "Unknown")
    provider = source.get("type", "")
    slug = source.get("url_or_slug", "")
    try:
        items = fetch_company(company, provider, slug)
        if items:
            seen_at = datetime.now(timezone.utc).isoformat()
            stamped = [{**item, "last_seen": seen_at} for item in items]
            db.save_listings(stamped)
        _record_status(source_id, "ok")
        return company, len(items)
    except Exception as e:  # keep previously saved rows on failed fetch
        status = f"failed: {type(e).__name__}"
        _record_status(source_id, status)
        return company, status


@router.get("/refresh")
def refresh(authorization: str = Header(default="")):
    secret = os.environ.get("CRON_SECRET")
    if not secret or authorization != f"Bearer {secret}":
        raise HTTPException(401, "Not allowed")

    enabled_sources = db.get_sources({"enabled": "eq.true", "order": "genre.asc,name.asc"})
    rss_sources = [s for s in enabled_sources if s.get("type") == "rss"]
    job_sources = [s for s in enabled_sources if s.get("type") in ("greenhouse", "lever")]

    with ThreadPoolExecutor(max_workers=9) as pool:
        news_results = dict(pool.map(_one_rss_source, rss_sources)) if rss_sources else {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        job_results = dict(pool.map(_one_job_source, job_sources)) if job_sources else {}
    return {"news": news_results, "jobs": job_results}
