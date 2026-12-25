import re
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter
from backend import db

router = APIRouter()

OPPORTUNITY_TERMS = (
    "developer program",
    "certification",
    "certified",
    "badge",
    "internship",
    "fellowship",
    "scholarship",
    "student program",
    "applications open",
    "apply now",
    "early access",
    "hackathon",
)

_OPPORTUNITY_RE = re.compile(
    r"\b(" + "|".join(re.escape(term) for term in OPPORTUNITY_TERMS) + r")\b",
    re.IGNORECASE,
)


def _matched_terms(item):
    text = f"{item.get('title') or ''} {item.get('summary') or ''}"
    seen = []
    for match in _OPPORTUNITY_RE.finditer(text):
        term = match.group(1).lower()
        if term not in seen:
            seen.append(term)
    return seen


@router.get("/news")
def news(view: str = "recent"):
    if view == "opportunities":
        rows = db.get_news({"order": "published_at.desc", "limit": "1000"})
        results = []
        for item in rows:
            matched = _matched_terms(item)
            if matched:
                results.append({**item, "matched_terms": matched})
        return results

    cutoff = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    op = "lt" if view == "archive" else "gte"
    return db.get_news({"published_at": f"{op}.{cutoff}",
                        "order": "published_at.desc", "limit": "200"})
