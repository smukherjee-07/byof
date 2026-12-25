import re
import httpx

INDIA_RE = re.compile(
    r"\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurgaon|gurugram|delhi|new delhi|kolkata|ahmedabad|jaipur|kochi|indore|chandigarh)\b",
    re.IGNORECASE,
)

INTERN_RE = re.compile(r"\b(intern|interns|internship)\b", re.IGNORECASE)

USER_AGENT = "BYOF job board reader"


def _is_india_role(location_text):
    return bool(location_text and INDIA_RE.search(location_text))


def _classify(title):
    return "internship" if INTERN_RE.search(title or "") else "job"


def _fetch_greenhouse(company, slug):
    url = f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs"
    r = httpx.get(url, timeout=15, follow_redirects=True, headers={"User-Agent": USER_AGENT})
    r.raise_for_status()
    jobs = r.json().get("jobs", [])
    listings = []
    for job in jobs:
        title = (job.get("title") or "").strip()
        link = (job.get("absolute_url") or "").strip()
        location = ((job.get("location") or {}).get("name") or "").strip()
        if not title or not link.startswith("http") or not _is_india_role(location):
            continue
        listings.append({
            "type": _classify(title),
            "company": company,
            "title": title,
            "location": location,
            "link": link,
        })
    return listings


def _fetch_lever(company, slug):
    url = f"https://api.lever.co/v0/postings/{slug}?mode=json"
    r = httpx.get(url, timeout=15, follow_redirects=True, headers={"User-Agent": USER_AGENT})
    r.raise_for_status()
    jobs = r.json()
    if not isinstance(jobs, list):
        return []
    listings = []
    for job in jobs:
        title = (job.get("text") or "").strip()
        link = (job.get("hostedUrl") or "").strip()
        categories = job.get("categories") or {}
        primary_location = (categories.get("location") or "").strip()
        all_locations = [loc.strip() for loc in (categories.get("allLocations") or []) if loc]
        combined_location = ", ".join(dict.fromkeys([loc for loc in [primary_location, *all_locations] if loc]))
        if not title or not link.startswith("http") or not _is_india_role(combined_location):
            continue
        location = primary_location or (all_locations[0] if all_locations else "")
        listings.append({
            "type": _classify(title),
            "company": company,
            "title": title,
            "location": location,
            "link": link,
        })
    return listings


def fetch_company(company, provider, slug):
    if provider == "greenhouse":
        return _fetch_greenhouse(company, slug)
    if provider == "lever":
        return _fetch_lever(company, slug)
    raise ValueError(f"Unsupported job board provider: {provider}")
