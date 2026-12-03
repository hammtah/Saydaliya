"""Slice B endpoint for spatial coverage."""

import logging

from fastapi import APIRouter, HTTPException, Query
import psycopg

from backend.db import connect_readonly
from zones.coverage_map import compute_coverage

router = APIRouter(tags=["coverage"])
logger = logging.getLogger(__name__)


@router.get("/coverage")
def coverage(radius_km: float = Query(3.0, ge=0.5, le=10, allow_inf_nan=False)):
    """Return green/amber GeoJSON zones and coverage percentages."""
    try:
        with connect_readonly() as conn:
            return compute_coverage(conn, radius_km * 1000)
    except psycopg.Error as exc:
        logger.warning("Coverage query unavailable (%s)", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Service de couverture indisponible.") from None
