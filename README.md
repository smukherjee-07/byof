# BYOF: Build Your Own Feed

## Run it
1. Test the feeds (no keys needed):
   `pip install -r requirements.txt` then `python check_feeds.py`
2. In Supabase, open SQL Editor and run `database/schema.sql`.
3. Copy `.env.example` to `.env` and fill it in. Never commit `.env`.
4. Backend: `uvicorn api.index:app --reload`
5. Frontend (second terminal): `npm install` then `npm run dev`
6. Fetch posts once:
   `curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:8000/api/refresh`
   (In Windows PowerShell use `curl.exe`.)

## Deploy on Vercel
Import the GitHub repo, add the three variables from `.env` in Project Settings, and deploy.
`vercel.json` refreshes the feed once a day.

## Not built yet
Hackathons, accounts, programs, jobs.
