import os
import httpx


def _call(method, table, **kw):
    headers = {"apikey": os.environ["SUPABASE_SECRET_KEY"], **kw.pop("headers", {})}
    url = f"{os.environ['SUPABASE_URL']}/rest/v1/{table}"
    r = httpx.request(method, url, headers=headers, timeout=15, **kw)
    r.raise_for_status()
    return r


def save_news(items):
    # Links already saved are skipped.
    _call("POST", "news", params={"on_conflict": "link"}, json=items,
          headers={"Prefer": "resolution=ignore-duplicates"})


def get_news(params):
    return _call("GET", "news", params=params).json()


def save_listings(items):
    # Upsert on link; omit first_seen so existing rows keep their original value.
    _call("POST", "listings", params={"on_conflict": "link"}, json=items,
          headers={"Prefer": "resolution=merge-duplicates"})


def get_listings(params):
    return _call("GET", "listings", params=params).json()


def get_sources(params=None):
    return _call("GET", "sources", params=params or {}).json()


def add_source(data):
    return _call("POST", "sources", json=data,
                 headers={"Prefer": "return=representation"}).json()


def update_source(source_id, data):
    return _call("PATCH", "sources", params={"id": f"eq.{source_id}"}, json=data,
                 headers={"Prefer": "return=representation"}).json()


def delete_source(source_id):
    return _call("DELETE", "sources", params={"id": f"eq.{source_id}"},
                 headers={"Prefer": "return=representation"}).json()
