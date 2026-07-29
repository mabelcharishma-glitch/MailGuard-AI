"""MailGuard - Spam Email Detector API."""
from __future__ import annotations
import io
import os
import csv
import uuid
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional, Any, Dict

import pandas as pd
from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

from ml.trainer import ensure_trained, train_and_persist, load_artifacts
from ml.predictor import predict, predict_batch

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MAX_CSV_BYTES = 5 * 1024 * 1024  # 5MB
MAX_CSV_ROWS = 10_000
MAX_TEXT_CHARS = 20_000

# Mongo
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# App
app = FastAPI(title="MailGuard API", version="1.0.0")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("mailguard")


# ------------- Schemas -------------
class PredictRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_TEXT_CHARS)


class Explanation(BaseModel):
    word: str
    weight: float


class PredictResponse(BaseModel):
    id: str
    label: str
    confidence: float
    spam_probability: float
    explanations: List[Explanation]
    timestamp: str


class HistoryItem(BaseModel):
    id: str
    text_snippet: str
    label: str
    confidence: float
    spam_probability: float
    timestamp: str
    source: str
    flagged: bool = False


class FeedbackRequest(BaseModel):
    prediction_id: str
    correct_label: str  # "spam" | "ham"


class RetrainRequest(BaseModel):
    include_feedback: bool = True


# ------------- Startup -------------
@app.on_event("startup")
async def on_startup():
    log.info("Ensuring model is trained...")
    metrics = ensure_trained()
    log.info(f"Model ready. Best: {metrics.get('best_model')} F1={metrics['models'][metrics['best_model']]['f1']:.3f}")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


# ------------- Helpers -------------
async def _store_prediction(item: Dict[str, Any]) -> None:
    await db.predictions.insert_one({**item})


def _snippet(text: str, n: int = 140) -> str:
    text = " ".join(text.split())
    return text if len(text) <= n else text[: n - 1] + "…"


# ------------- Routes -------------
@api.get("/")
async def root():
    return {"service": "MailGuard", "status": "ok"}


@api.get("/health")
async def health():
    _, _, metrics = load_artifacts()
    return {"ok": True, "model_ready": bool(metrics)}


@api.post("/predict", response_model=PredictResponse)
async def predict_one(req: PredictRequest):
    text = req.text.strip()
    if not text:
        raise HTTPException(400, "text cannot be empty")
    result = predict(text)
    doc = {
        "id": str(uuid.uuid4()),
        "text": text,
        "text_snippet": _snippet(text),
        "label": result["label"],
        "confidence": result["confidence"],
        "spam_probability": result["spam_probability"],
        "explanations": result["explanations"],
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "source": "single",
        "flagged": False,
    }
    await _store_prediction(doc)
    return PredictResponse(**{k: doc[k] for k in ("id", "label", "confidence", "spam_probability", "explanations", "timestamp")})


@api.post("/predict/batch")
async def predict_csv(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Only .csv files are supported")

    contents = await file.read()
    if len(contents) > MAX_CSV_BYTES:
        raise HTTPException(413, f"File too large. Max {MAX_CSV_BYTES // (1024 * 1024)}MB")

    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"Invalid CSV: {e}")

    if len(df) == 0:
        raise HTTPException(400, "CSV is empty")
    if len(df) > MAX_CSV_ROWS:
        raise HTTPException(413, f"Too many rows. Max {MAX_CSV_ROWS}")

    text_col = None
    for c in df.columns:
        if c.strip().lower() in ("text", "email", "message", "body", "content"):
            text_col = c
            break
    if text_col is None:
        raise HTTPException(400, "CSV must contain a 'text' (or email/message/body) column")

    texts = df[text_col].astype(str).fillna("").tolist()
    results = predict_batch(texts)

    df_out = df.copy()
    df_out["predicted_label"] = [r["label"] for r in results]
    df_out["spam_probability"] = [round(r["spam_probability"], 4) for r in results]
    df_out["confidence"] = [round(r["confidence"], 4) for r in results]

    # Persist batch summary
    now = datetime.now(timezone.utc).isoformat()
    batch_id = str(uuid.uuid4())
    docs = []
    for i, (t, r) in enumerate(zip(texts, results)):
        docs.append({
            "id": str(uuid.uuid4()),
            "batch_id": batch_id,
            "text": t[:5000],
            "text_snippet": _snippet(t),
            "label": r["label"],
            "confidence": r["confidence"],
            "spam_probability": r["spam_probability"],
            "explanations": [],
            "timestamp": now,
            "source": "batch",
            "flagged": False,
        })
    if docs:
        await db.predictions.insert_many(docs)

    buf = io.StringIO()
    df_out.to_csv(buf, index=False)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=mailguard_predictions_{batch_id[:8]}.csv",
            "x-batch-id": batch_id,
            "x-rows": str(len(docs)),
            "x-spam-count": str(sum(1 for r in results if r["label"] == "spam")),
        },
    )


@api.get("/model/metrics")
async def model_metrics():
    _, _, metrics = load_artifacts()
    if not metrics:
        raise HTTPException(500, "Model artifacts missing")
    return metrics


@api.post("/model/retrain")
async def retrain(req: RetrainRequest):
    # Optionally augment training with feedback
    from ml.dataset import get_seed_dataset
    texts, labels = get_seed_dataset()
    if req.include_feedback:
        feedback = await db.feedback.find({}, {"_id": 0}).to_list(5000)
        for fb in feedback:
            if fb.get("text") and fb.get("correct_label") in ("spam", "ham"):
                texts.append(fb["text"])
                labels.append(1 if fb["correct_label"] == "spam" else 0)
    metrics = train_and_persist(texts, labels)
    return {"retrained": True, "metrics": metrics, "n_feedback_used": len(texts) - len(get_seed_dataset()[0])}


@api.get("/history", response_model=List[HistoryItem])
async def get_history(limit: int = 50):
    limit = max(1, min(limit, 500))
    cursor = db.predictions.find({}, {"_id": 0, "text": 0, "explanations": 0}).sort("timestamp", -1).limit(limit)
    items = await cursor.to_list(limit)
    return items


@api.get("/history/{prediction_id}")
async def get_prediction(prediction_id: str):
    doc = await db.predictions.find_one({"id": prediction_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Prediction not found")
    return doc


@api.post("/feedback")
async def submit_feedback(req: FeedbackRequest):
    if req.correct_label not in ("spam", "ham"):
        raise HTTPException(400, "correct_label must be 'spam' or 'ham'")
    pred = await db.predictions.find_one({"id": req.prediction_id}, {"_id": 0})
    if not pred:
        raise HTTPException(404, "Prediction not found")
    fb = {
        "id": str(uuid.uuid4()),
        "prediction_id": req.prediction_id,
        "text": pred.get("text", ""),
        "predicted_label": pred["label"],
        "correct_label": req.correct_label,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    await db.feedback.insert_one(fb)
    await db.predictions.update_one({"id": req.prediction_id}, {"$set": {"flagged": True}})
    return {"ok": True, "feedback_id": fb["id"]}


@api.get("/stats")
async def stats():
    total = await db.predictions.count_documents({})
    spam = await db.predictions.count_documents({"label": "spam"})
    ham = await db.predictions.count_documents({"label": "ham"})
    flagged = await db.predictions.count_documents({"flagged": True})
    # daily breakdown last 14 days
    pipeline = [
        {"$addFields": {"day": {"$substr": ["$timestamp", 0, 10]}}},
        {"$group": {"_id": {"day": "$day", "label": "$label"}, "count": {"$sum": 1}}},
        {"$sort": {"_id.day": 1}},
    ]
    agg = await db.predictions.aggregate(pipeline).to_list(1000)
    daily: Dict[str, Dict[str, int]] = {}
    for row in agg:
        day = row["_id"]["day"]
        label = row["_id"]["label"]
        daily.setdefault(day, {"spam": 0, "ham": 0})
        daily[day][label] = row["count"]
    daily_list = [{"day": d, **v} for d, v in sorted(daily.items())][-14:]
    return {
        "total_predictions": total,
        "spam_count": spam,
        "ham_count": ham,
        "flagged_count": flagged,
        "daily": daily_list,
    }


@api.post("/seed-demo")
async def seed_demo():
    """Pre-populate 3 demo predictions so the UI looks polished on first load."""
    existing = await db.predictions.count_documents({"source": "seed"})
    if existing >= 3:
        return {"seeded": False, "reason": "already seeded"}

    demo_texts = [
        "Hi Sarah, just circling back on the Q4 pipeline forecast. Would love your review before we present to the risk committee on Thursday. Thanks!",
        "CONGRATULATIONS! You have won a FREE iPhone 15! Click http://claim-prize.example.com within 24 hours to claim your reward before it expires!",
        "Please find attached the executed swap confirmation for the natural gas trade booked on Monday. Trade will settle T+2 per the master agreement.",
    ]
    inserted = []
    for t in demo_texts:
        r = predict(t)
        doc = {
            "id": str(uuid.uuid4()),
            "text": t,
            "text_snippet": _snippet(t),
            "label": r["label"],
            "confidence": r["confidence"],
            "spam_probability": r["spam_probability"],
            "explanations": r["explanations"],
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "source": "seed",
            "flagged": False,
        }
        await _store_prediction(doc)
        inserted.append(doc["id"])
    return {"seeded": True, "ids": inserted}


# ------------- Mount -------------
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
