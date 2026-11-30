# confirm/, zones/, api/, mobile/ (Slice B: is it really open?)

Features 5, 6 and 7 of the brief. Run every command from the **repo root** (except the `mobile/` ones).

| Folder | Feature | What is in it |
|---|---|---|
| `confirm/` | 5 and 6 | `consumer.py` (topic `confirmations` -> database), `simulator.py` (fake reports), `freshness.py` ("Confirmed 12 min ago" label) |
| `zones/` | 7 | `coverage_map.py` (green / amber zones with PostGIS) |
| `api/` | 5, 6, 7 | The Python API the phone talks to (FastAPI). Slice C adds its own router later. |
| `mobile/` | 5, 6, 7 | The Expo (React Native) app: Status screen, Coverage screen, `ConfirmationPanel` |

No new SQL file: the `confirmations` table and the `v_open_now` view already exist in `sql/03_...`. Nothing in Slice B uses the `is_24h` column, so removing it later will not break anything here.

## One-time setup

| Command | What it does |
|---|---|
| `pip install -r requirements.txt` | Adds `fastapi` and `uvicorn` to the Kafka and PostgreSQL libraries. |
| `docker compose up -d` and the seed, as in the main README | Database and Kafka must be running, with the 20 fake pharmacies and the fake duty data. |
| `docker exec pharmacy-kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092 --create --if-not-exists --topic confirmations --partitions 3` | Creates the `confirmations` Kafka topic (the mailbox for reports). |
| `cd mobile && npm install` | Installs the app (Expo SDK 58). See `mobile/README.md` for the phone. |

## Running it

Use four terminals.

| Terminal | Command | What it does |
|---|---|---|
| 1 | `python confirm/consumer.py` | Listens to `confirmations`, checks each message, stores it. Bad messages are logged and skipped. Ctrl+C to stop. |
| 2 | `uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload` | The API. `--host 0.0.0.0` lets your phone reach it. |
| 3 | `cd mobile && npx expo start` | Scan the QR code with Expo Go. |
| 4 | the commands below | Fake reports, checks. |

### Fake reports (feature 5)

| Command | What it does |
|---|---|
| `python confirm/simulator.py send --pharmacy 16 --status closed` | ONE report: the demo. |
| `python confirm/simulator.py burst --count 8` | 8 reports at once (about 30% closed). |
| `python confirm/simulator.py live` | One random report every 3 seconds, until Ctrl+C. |
| `python confirm/simulator.py live --interval 1 --bad-rate 0.2` | Faster, with 20% garbage messages, to see the consumer survive them. |

### Checking the result

| Command | What it does |
|---|---|
| `python confirm/freshness.py` | Every pharmacy open now with its label ("Confirmed open 12 min ago" / "Not confirmed recently, call first"). |
| `python confirm/freshness.py --recent` | Same, plus the 10 latest reports (open and closed). |
| `python zones/coverage_map.py` | "37.8% of the area has no on-duty pharmacy within 3 km tonight." |
| `python zones/coverage_map.py --radius-km 2 --geojson zones.geojson` | Another radius, and saves the zones. Drag the file onto https://geojson.io to see them. |
| `docker exec pharmacy-db psql -U pharma -d pharmacy -c "SELECT * FROM confirmations ORDER BY confirmed_at DESC LIMIT 5"` | The reports, straight from the database. |

## One-minute demo

1. Phone: open the **Coverage** tab. With the seed data it says about **37.8%**.
2. Terminal 4: `python confirm/simulator.py send --pharmacy 16 --status closed`
3. Within 5 seconds: the pharmacy pin disappears, the green zone shrinks, the sentence says about **45.7%**.
4. **Status** tab: Pharmacie Belvedere is gone from the list and appears in "Latest reports".
5. Tap "It's closed" on another pharmacy in the app itself: same effect, through API -> Kafka -> consumer -> database.

(The percentages come from the fake seed data. They change with real data, and with the time of day because the seed duty windows are relative to "now".)

## How a report travels

```
phone: tap "It's closed"
  -> POST /confirmations (api/)        checks the pharmacy exists, stamps event_id + confirmed_at
  -> Kafka topic `confirmations`       the mailbox: absorbs bursts, nobody waits for anybody
  -> confirm/consumer.py               validates, INSERT ... ON CONFLICT (event_id) DO NOTHING
  -> table `confirmations`
  -> view `v_open_now`                 closed in the last 60 min = not open; a newer "open" cancels it
  -> GET /open-now and GET /coverage   the phone refreshes every 5 seconds
```

Reading (`/open-now`, `/coverage`) does **not** use Kafka: it asks the database directly.

## Useful to know

- **Settings** are environment variables with the same defaults as Slice A: `DATABASE_URL`, `KAFKA_BOOTSTRAP`, and `GROUP_ID` (consumer group, default `confirmations-consumer`).
- **Clear all reports:** `docker exec pharmacy-db psql -U pharma -d pharmacy -c "DELETE FROM confirmations"`
- **Coverage study area:** the green zone is the 3 km circles around the open pharmacies. The "area" the percentage is measured against is the 3 km circles around *every* pharmacy in the database, so the sea and the empty countryside do not count as "no pharmacy".
- **Closed rule:** a "closed" report counts for 60 minutes (rule of `v_open_now`), then the pharmacy is back if it is still on duty.
- The message formats and the endpoints are in `docs/data-contract.md`. Do not change them without telling the team.
