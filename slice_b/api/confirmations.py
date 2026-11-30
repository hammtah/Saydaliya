"""Slice B, feature 5 + 6 endpoints: send a report, read the freshness of what is open."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from api.db import get_conn, rows_as_dicts
from api.kafka_producer import PublishError, build_message, publish_confirmation
# The SQL lives in the script (python confirm/freshness.py) and is reused here: one definition.
from confirm.freshness import OPEN_NOW_QUERY, RECENT_QUERY

router = APIRouter()


class ConfirmationIn(BaseModel):
    pharmacy_id: int
    status: Literal["open", "closed"]


@router.post("/confirmations", status_code=202)
def send_confirmation(body: ConfirmationIn, conn=Depends(get_conn)):
    """The two buttons "It's open" / "It's closed".

    202 Accepted = "received and queued", not "already in the database": the consumer
    stores it a moment later. The app refreshes shortly after to see the effect.
    """
    # The consumer would skip an unknown pharmacy anyway, but then the user would never know.
    # A quick check lets us answer "this pharmacy does not exist" right away.
    exists = conn.execute("SELECT 1 FROM pharmacies WHERE id = %s", (body.pharmacy_id,)).fetchone()
    if not exists:
        raise HTTPException(status_code=404, detail="Unknown pharmacy")

    message = build_message(body.pharmacy_id, body.status)
    try:
        publish_confirmation(message)
    except PublishError as exc:
        raise HTTPException(status_code=503, detail=f"Could not queue the report: {exc}")
    return {"event_id": message["event_id"], "status": message["status"]}


@router.get("/open-now")
def open_now(conn=Depends(get_conn)):
    """Every pharmacy open now, with the data for the "Confirmed 12 min ago" label.

    last_status / minutes_ago are null when nobody reported in the last 60 minutes:
    the app then shows "Not confirmed recently, call first".
    """
    return rows_as_dicts(conn.execute(OPEN_NOW_QUERY))


@router.get("/confirmations/recent")
def recent_confirmations(limit: int = Query(10, ge=1, le=50), conn=Depends(get_conn)):
    """The latest reports, "closed" ones included (those pharmacies are not in /open-now)."""
    return rows_as_dicts(conn.execute(RECENT_QUERY, {"limit": limit}))
