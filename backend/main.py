"""Point d'entrée FastAPI ; aucune connexion à PostgreSQL ou Kafka."""

from fastapi import FastAPI

app = FastAPI(
    title="Night Pharmacy Finder",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


@app.get("/health")
async def health() -> dict[str, str]:
    """Indique seulement que le processus API répond."""
    return {"status": "ok"}
