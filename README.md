# SafeSite Watch: helmet and safety-vest dashboard

A live dashboard for the final year project. A FastAPI backend runs your trained YOLO model
(`backend/models/best_model.pt`, classes: Helmet, NoHelmet, NoVest, Vest) and a React dashboard shows the
detections, raises alerts, and keeps a log of violations.

## Run it (one command, no Node needed)

The dashboard is already built in `frontend/dist`, and the backend serves it.

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

Open http://localhost:8000 . Use **Chrome, Edge or Firefox**. The webcam works on `localhost`.

## Develop the frontend

```bash
# terminal 1: backend (as above)   terminal 2:
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to port 8000
npm run build      # rebuilds frontend/dist
```

## How to use it

1. Check the pill at the top right says **Model online**.
2. Pick a source: **Webcam**, **Video file**, or **Image**, then press Start (or choose a file).
3. A red banner (and a beep, if sound is on) appears when a *No Helmet* or *No Vest* is detected.
4. Each violation is logged once per cooldown window with a snapshot, the time and the confidence.
   **Export CSV** saves the log. **Reset session** clears the counters.
5. The sidebar shows live counts, a compliance ring, detection speed, and settings
   (confidence threshold, alert cooldown, detections per second, sound, labels).

Compliance in the ring is the share of detections in the current frame that are *Helmet* or *Vest*
(smoothed over a few frames).

## How it works

| Part | What it does |
| --- | --- |
| `backend/app/main.py` | Loads the model once. `POST /api/detect` takes one image or frame and returns boxes (0 to 1), labels, confidences and a violation flag. `GET /api/health` returns the model details. |
| `frontend/src/components/Stage.jsx` | Opens the webcam or file, sends a frame to the backend a few times per second, and draws the boxes on a canvas. |
| `frontend/src/App.jsx` | Counts detections, computes compliance, applies the alert cooldown, and writes the violation log. |

## Settings you may want to change

* Another model file: `MODEL_PATH=/path/to/best.pt uvicorn app.main:app --port 8000`
* Violation classes are `NoHelmet` and `NoVest` (set in `VIOLATION_KEYS` in `main.py`).
* If the camera or video feels slow, lower **Max detections per second** in the settings.

## Troubleshooting

* **Backend offline pill:** the backend is not running, or it is not on port 8000.
* **Camera blocked:** allow camera access in the browser address bar, and open the app on `localhost`.
* **First run is slow:** installing `ultralytics` downloads PyTorch, which is large.
