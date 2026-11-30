"""The API the mobile app talks to.

Run from the repo root:
    pip install -r requirements.txt
    uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload

--host 0.0.0.0 is needed so your phone (same Wi-Fi) can reach it. Interactive docs: /docs

Each slice adds its own router here (one file per slice: confirmations.py, coverage.py are
Slice B). Slice C will add its "nearest pharmacy" router the same way.
"""

from fastapi import FastAPI

from api import confirmations, coverage

app = FastAPI(title="Night Pharmacy Finder API")

app.include_router(confirmations.router)  # Slice B, features 5 and 6
app.include_router(coverage.router)       # Slice B, feature 7


@app.get("/health")
def health():
    return {"status": "ok"}
