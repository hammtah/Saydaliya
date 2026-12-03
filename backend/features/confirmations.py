"""Slice B endpoints for pharmacy confirmations and report freshness."""

import logging
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
import psycopg

from backend.db import connect_readonly
from backend.features.confirmation_producer import PublishError, build_message, publish_confirmation
from confirm.freshness import OPEN_NOW_QUERY, RECENT_QUERY

router = APIRouter(tags=["confirmations"])
logger = logging.getLogger(__name__)


class ConfirmationIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    pharmacy_id: int = Field(strict=True, ge=1)
    status: Literal["open", "closed"]


@router.post("/confirmations", status_code=202)
def send_confirmation(body: ConfirmationIn):
    """Queue a report in Kafka; 202 does not mean the consumer has stored it yet."""
    try:
        with connect_readonly() as conn:
            exists = conn.execute(
                "SELECT 1 FROM pharmacies WHERE id = %s",
                (body.pharmacy_id,),
            ).fetchone()
    except psycopg.Error as exc:
        logger.warning("Confirmation lookup unavailable (%s)", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Service de confirmation indisponible.") from None
    if not exists:
        raise HTTPException(status_code=404, detail="Pharmacie inconnue.")

    message = build_message(body.pharmacy_id, body.status)
    try:
        publish_confirmation(message)
    except PublishError:
        raise HTTPException(status_code=503, detail="Impossible d’envoyer le signalement.") from None
    return {"event_id": message["event_id"], "status": message["status"]}


@router.get("/open-now")
def open_now():
    """Open pharmacies and database-calculated confirmation ages."""
    try:
        with connect_readonly() as conn:
            return conn.execute(OPEN_NOW_QUERY).fetchall()
    except psycopg.Error as exc:
        logger.warning("Open-now query unavailable (%s)", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Service de recherche indisponible.") from None


@router.get("/confirmations/recent")
def recent_confirmations(limit: int = Query(10, ge=1, le=50)):
    """Recent reports, including closed pharmacies excluded from /open-now."""
    try:
        with connect_readonly() as conn:
            return conn.execute(RECENT_QUERY, {"limit": limit}).fetchall()
    except psycopg.Error as exc:
        logger.warning("Recent confirmations query unavailable (%s)", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Service de recherche indisponible.") from None
