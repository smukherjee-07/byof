from datetime import datetime
from fastapi import APIRouter
from backend import db

router = APIRouter()


def _parse_ts(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


@router.get("/jobs")
def jobs():
    rows = db.get_listings({"order": "first_seen.desc", "limit": "2000"})

    # Keep only listings seen in the latest successful fetch for each company.
    latest_by_company = {}
    for row in rows:
        company = row.get("company")
        ts = _parse_ts(row.get("last_seen"))
        if not company or not ts:
            continue
        prev = latest_by_company.get(company)
        if prev is None or ts > prev:
            latest_by_company[company] = ts

    active = []
    for row in rows:
        company = row.get("company")
        ts = _parse_ts(row.get("last_seen"))
        latest = latest_by_company.get(company)
        if latest is not None and ts == latest:
            active.append(row)

    return active
