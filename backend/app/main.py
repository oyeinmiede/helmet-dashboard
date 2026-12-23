"""Helmet and safety-vest detection API.

Loads the trained YOLO11n model once and exposes:
  GET  /api/health   model information and status
  POST /api/detect   detect objects in one image or video frame
If frontend/dist exists (after `npm run build`), it is served at / so the whole
dashboard runs from a single command.
"""
import os
import re
import threading
import time
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "backend" / "models" / "best_model.pt"))
IMGSZ = int(os.getenv("IMGSZ", "640"))
DIST = ROOT / "frontend" / "dist"

# Classes that count as safety violations (compared in a normalised form)
VIOLATION_KEYS = {"nohelmet", "novest"}

model = YOLO(str(MODEL_PATH))
_lock = threading.Lock()          # one prediction at a time on the shared model


def class_key(name: str) -> str:
    """'NoHelmet' / 'no_helmet' / 'No Helmet' -> 'nohelmet'."""
    return re.sub(r"[\s_\-]+", "", str(name)).lower()


def pretty(name: str) -> str:
    """'NoHelmet' -> 'No Helmet'."""
    return re.sub(r"(?<=[a-z])(?=[A-Z])", " ", str(name)).replace("_", " ").strip()


# Warm-up so the first real frame is not slow
with _lock:
    model.predict(np.zeros((IMGSZ, IMGSZ, 3), dtype=np.uint8), imgsz=IMGSZ, verbose=False)

app = FastAPI(title="Helmet and Safety-Gear Detection API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://helmet-dashboard-steel.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "model": MODEL_PATH.name,
        "imgsz": IMGSZ,
        "classes": [pretty(n) for _, n in sorted(model.names.items())],
        "violation_classes": sorted(
            pretty(n) for n in model.names.values() if class_key(n) in VIOLATION_KEYS
        ),
    }


@app.post("/api/detect")
def detect(
    file: UploadFile = File(...),
    conf: float = Query(0.4, ge=0.05, le=0.95),
    iou: float = Query(0.5, ge=0.1, le=0.9),
):
    data = file.file.read()
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode the image")
    height, width = img.shape[:2]

    start = time.perf_counter()
    with _lock:
        result = model.predict(img, imgsz=IMGSZ, conf=conf, iou=iou, verbose=False)[0]
    elapsed_ms = (time.perf_counter() - start) * 1000

    detections = []
    for box in result.boxes:
        x1, y1, x2, y2 = [round(float(v), 5) for v in box.xyxyn[0].tolist()]   # 0..1
        name = model.names[int(box.cls[0])]
        key = class_key(name)
        detections.append(
            {
                "label": pretty(name),
                "key": key,
                "confidence": round(float(box.conf[0]), 4),
                "box": [x1, y1, x2, y2],
                "violation": key in VIOLATION_KEYS,
            }
        )
    detections.sort(key=lambda d: d["confidence"], reverse=True)

    return {
        "width": width,
        "height": height,
        "inference_ms": round(elapsed_ms, 1),
        "detections": detections,
        "violations": sorted({d["label"] for d in detections if d["violation"]}),
    }


# Serve the built dashboard (npm run build) from the same server
if DIST.exists():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="dashboard")
