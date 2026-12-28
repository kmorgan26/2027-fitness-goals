#!/usr/bin/env python3
"""
Syncs 2027 Strava activities to data.json.

Required env vars:
  STRAVA_CLIENT_ID      – numeric client ID from Strava API settings
  STRAVA_CLIENT_SECRET  – client secret from Strava API settings
  STRAVA_REFRESH_TOKEN  – offline refresh token (needs activity:read scope)

Dependencies: pip install requests
"""

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

TOKEN_URL        = "https://www.strava.com/oauth/token"
ACTIVITIES_URL   = "https://www.strava.com/api/v3/athlete/activities"
METERS_PER_MILE  = 1609.344
HALF_MARATHON_MI = 13.1

# Unix timestamp for 2027-01-01 00:00:00 UTC
START_OF_2027 = int(datetime(2027, 1, 1, tzinfo=timezone.utc).timestamp())

# data.json lives one level up from this script (repo root)
DATA_JSON = Path(__file__).resolve().parent.parent / "data.json"


def _get_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        sys.exit(f"Error: environment variable {name!r} is not set.")
    return value


def refresh_access_token(client_id: str, client_secret: str, refresh_token: str) -> str:
    resp = requests.post(TOKEN_URL, data={
        "client_id":     client_id,
        "client_secret": client_secret,
        "refresh_token": refresh_token,
        "grant_type":    "refresh_token",
    }, timeout=30)
    if not resp.ok:
        print(f"Strava error {resp.status_code}: {resp.text}")
    resp.raise_for_status()

    return resp.json()["access_token"]


def fetch_all_activities(access_token: str) -> list:
    """Pages through /athlete/activities returning every activity after START_OF_2027."""
    headers    = {"Authorization": f"Bearer {access_token}"}
    activities = []
    page       = 1

    while True:
        resp = requests.get(ACTIVITIES_URL, headers=headers, params={
            "after":    START_OF_2027,
            "per_page": 200,
            "page":     page,
        }, timeout=30)
        resp.raise_for_status()
        batch = resp.json()
        if not batch:
            break
        activities.extend(batch)
        if len(batch) < 200:
            break
        page += 1

    return activities


def _calc_longest_streak(run_dates: set) -> tuple:
    """Return (days, start_iso, end_iso) for the longest consecutive run streak."""
    if not run_dates:
        return 0, None, None
    from datetime import date as _date
    sorted_dates = sorted(_date.fromisoformat(d) for d in run_dates)
    best_len, best_start, best_end = 1, sorted_dates[0], sorted_dates[0]
    cur_len, cur_start = 1, sorted_dates[0]
    for i in range(1, len(sorted_dates)):
        if (sorted_dates[i] - sorted_dates[i - 1]).days == 1:
            cur_len += 1
            if cur_len > best_len:
                best_len = cur_len
                best_start = cur_start
                best_end = sorted_dates[i]
        else:
            cur_len, cur_start = 1, sorted_dates[i]
    return best_len, best_start.isoformat(), best_end.isoformat()


def process_activities(activities: list) -> dict:
    total_miles      = 0.0
    run_count        = 0
    longest_run_mi   = 0.0
    longest_run_date = None
    run_dates        = set()   # unique YYYY-MM-DD dates that have a Run
    hm_date          = None    # earliest date a run >= 13.1 mi was recorded
    squat_days       = set()   # unique YYYY-MM-DD dates with 'squat' in title

    for a in activities:
        # sport_type is the newer field; fall back to type for older activities
        activity_type = a.get("sport_type") or a.get("type", "")
        name          = a.get("name", "")
        # start_date_local is in the athlete's local timezone without offset
        date_str      = (a.get("start_date_local") or a.get("start_date", ""))[:10]

        if activity_type == "Run":
            miles = a.get("distance", 0) / METERS_PER_MILE
            total_miles += miles
            run_count   += 1
            run_dates.add(date_str)
            if miles > longest_run_mi:
                longest_run_mi   = miles
                longest_run_date = date_str
            if miles >= HALF_MARATHON_MI:
                # keep the earliest qualifying date
                if hm_date is None or date_str < hm_date:
                    hm_date = date_str

        if "squat" in name.lower():
            squat_days.add(date_str)

    avg_miles = round(total_miles / run_count, 2) if run_count else 0.0
    streak_days, streak_start, streak_end = _calc_longest_streak(run_dates)

    return {
        "squats": {
            "daysCompleted": len(squat_days),
        },
        "running": {
            "milesCompleted": round(total_miles, 2),
        },
        "halfMarathon": {
            "completed":    hm_date is not None,
            "dateAchieved": hm_date,
        },
        "longestRun": {
            "miles": round(longest_run_mi, 2),
            "date":  longest_run_date,
        },
        "totalRuns":     run_count,
        "avgMilesPerRun": avg_miles,
        "longestStreak": {
            "days":      streak_days,
            "startDate": streak_start,
            "endDate":   streak_end,
        },
    }


def main() -> None:
    now_utc = datetime.now(timezone.utc)
    if now_utc.timestamp() < START_OF_2027:
        print(f"2027 has not started yet (current UTC date: {now_utc.date()}). Skipping Strava sync.")
        return

    client_id     = _get_env("STRAVA_CLIENT_ID")
    client_secret = _get_env("STRAVA_CLIENT_SECRET")
    refresh_token = _get_env("STRAVA_REFRESH_TOKEN")

    print("Refreshing Strava access token…")
    access_token = refresh_access_token(client_id, client_secret, refresh_token)

    print("Fetching 2027 activities…")
    activities = fetch_all_activities(access_token)
    print(f"  {len(activities)} activit{'y' if len(activities) == 1 else 'ies'} fetched")

    data = process_activities(activities)

    print(f"  Running total   : {data['running']['milesCompleted']} mi")
    print(f"  Total runs      : {data['totalRuns']}")
    print(f"  Avg per run     : {data['avgMilesPerRun']} mi")
    print(f"  Longest run     : {data['longestRun']['miles']} mi on {data['longestRun']['date']}")
    print(f"  Longest streak  : {data['longestStreak']['days']} day(s)")
    print(f"  Squat days      : {data['squats']['daysCompleted']}")
    hm = data["halfMarathon"]
    print(f"  Half-marathon   : {'completed ' + hm['dateAchieved'] if hm['completed'] else 'not yet completed'}")

    with open(DATA_JSON, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2)
        fh.write("\n")
    print(f"Wrote {DATA_JSON}")


if __name__ == "__main__":
    main()
