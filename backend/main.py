"""API commune ; /health reste indépendant de PostgreSQL et de Kafka."""

from fastapi import FastAPI

from backend.features.nearest import router as nearest_router
from backend.features.routes import router as routes_router

app = FastAPI(
    title="Night Pharmacy Finder",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.include_router(nearest_router)
app.include_router(routes_router)


@app.get("/health")
async def health() -> dict[str, str]:
    """Indique seulement que le processus API répond."""
    return {"status": "ok"}
