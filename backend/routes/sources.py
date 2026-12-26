from typing import Optional
import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend import db

router = APIRouter()

VALID_TYPES = ("rss", "greenhouse", "lever")
VALID_GENRES = ("news", "opportunities", "jobs", "hackathons")


class SourceCreate(BaseModel):
    name: str
    type: str
    url_or_slug: str
    genre: str


class SourceUpdate(BaseModel):
    enabled: Optional[bool] = None
    name: Optional[str] = None
    genre: Optional[str] = None


@router.get("/sources")
def list_sources():
    return db.get_sources({"order": "genre.asc,name.asc"})


@router.post("/sources", status_code=201)
def create_source(payload: SourceCreate):
    name = payload.name.strip()
    source_type = payload.type.strip().lower()
    url_or_slug = payload.url_or_slug.strip()
    genre = payload.genre.strip().lower()

    if not name:
        raise HTTPException(400, "Name is required.")
    if source_type not in VALID_TYPES:
        raise HTTPException(400, f"Type must be one of: {', '.join(VALID_TYPES)}.")
    if genre not in VALID_GENRES:
        raise HTTPException(400, f"Genre must be one of: {', '.join(VALID_GENRES)}.")
    if not url_or_slug:
        raise HTTPException(400, "URL or board slug is required.")
    if source_type == "rss" and not (url_or_slug.startswith("http://") or url_or_slug.startswith("https://")):
        raise HTTPException(400, "RSS URL must start with http:// or https://.")

    try:
        rows = db.add_source({
            "name": name,
            "type": source_type,
            "url_or_slug": url_or_slug,
            "genre": genre,
        })
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 409:
            raise HTTPException(409, "A source with that URL or slug already exists.")
        raise HTTPException(502, f"Database error ({e.response.status_code}).")

    if not rows:
        raise HTTPException(502, "Source was not returned after insert.")
    return rows[0]


@router.patch("/sources/{source_id}")
def patch_source(source_id: int, payload: SourceUpdate):
    updates = {}
    if payload.enabled is not None:
        updates["enabled"] = payload.enabled
    if payload.name is not None:
        name = payload.name.strip()
        if not name:
            raise HTTPException(400, "Name cannot be empty.")
        updates["name"] = name
    if payload.genre is not None:
        genre = payload.genre.strip().lower()
        if genre not in VALID_GENRES:
            raise HTTPException(400, f"Genre must be one of: {', '.join(VALID_GENRES)}.")
        updates["genre"] = genre

    if not updates:
        raise HTTPException(400, "No fields to update.")

    try:
        rows = db.update_source(source_id, updates)
    except httpx.HTTPStatusError as e:
        raise HTTPException(502, f"Database error ({e.response.status_code}).")

    if not rows:
        raise HTTPException(404, "Source not found.")
    return rows[0]


@router.delete("/sources/{source_id}")
def remove_source(source_id: int):
    try:
        rows = db.delete_source(source_id)
    except httpx.HTTPStatusError as e:
        raise HTTPException(502, f"Database error ({e.response.status_code}).")

    if not rows:
        raise HTTPException(404, "Source not found.")
    return {"deleted": source_id}
