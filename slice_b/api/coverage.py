"""Slice B, feature 7 endpoint: the coverage map."""

from fastapi import APIRouter, Depends, Query

from api.db import get_conn
# The SQL lives in the script (python zones/coverage_map.py) and is reused here.
from zones.coverage_map import compute_coverage

router = APIRouter()


@router.get("/coverage")
def coverage(radius_km: float = Query(3.0, ge=0.5, le=10), conn=Depends(get_conn)):
    """Green / amber zones as GeoJSON + the percentages. Computed live, nothing is cached."""
    return compute_coverage(conn, radius_km * 1000)
