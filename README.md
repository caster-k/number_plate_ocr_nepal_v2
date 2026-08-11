# License Plate System v2 (Docker)

Nepali (Devanagari) + English **license plate recognition** microservice **v2**
built on the new PaddleOCR 3.x (PP-OCRv5) engine, which ships a dedicated
Nepali recognition model (`devanagari_PP-OCRv5_mobile_rec`). It reads Nepali
digits cleanly (e.g. `बा १६ ज ४५६७`), unlike v1's PaddleOCR 2.8.1.

- **YOLO** object detection (`backend/models/best.pt`) finds the plate in a photo.
- **PaddleOCR 3.7** (`lang="ne"` + `lang="en"`) reads the text off the cropped plate.
- **FastAPI** serves the API and a small web UI on the same port.

Everything you need to run the server is in this folder and is fully Dockerized.

---

## Folder layout

```
v2_license_plate_system/
├── backend/                 # the server application
│   ├── main.py              # FastAPI entry point
│   ├── api/routes.py        # /api/detect, /api/ip-camera
│   ├── services/            # detector.py, ocr.py, image_processing.py
│   ├── models/best.pt       # trained YOLO plate-detection weights
│   └── static/              # web UI (index.html, script.js, style.css)
├── .venv/                   # local Python 3.12 venv (host-only, NOT used by Docker)
├── requirements.txt         # pinned server dependencies (matching the venv)
├── Dockerfile               # builds the image (python:3.12-slim, CPU PyTorch)
├── docker-compose.yml       # port 8000, persistent PaddleOCR 3.x model cache
└── README.md
```

## Run the server with Docker (recommended)

> **Before starting:** if a previous version's container (`license-plate-ocr`)
> is still bound to port 8000, stop it first so the v2 container can bind that
> port (`docker compose stop` from that project's folder).

```bash
# 1. always from this folder
cd v2_license_plate_system

# 2. build the image and start the container
docker compose up -d --build

# 3. open the web UI
#       http://localhost:8000

# 4. or call the API directly
curl -X POST http://localhost:8000/api/detect \
     -F "file=@/path/to/vehicle_photo.jpg"
```

Other useful commands:

```bash
docker compose logs -f        # watch logs
docker compose ps             # container status
docker compose restart        # restart the service
docker compose down           # stop and remove the container (volume stays)
```

> **First start note:** the first `docker compose up` downloads the PaddleOCR 3.x
> detection/recognition model files into the Docker volume
> `v2_license_plate_system_paddleocr-models`. This needs internet access once;
> later restarts are instant.

## Run with plain `docker run` (no compose)

```bash
docker build -t license-plate-system-v2:latest .
docker run -d --name license-plate-ocr-v2 \
       -p 8000:8000 \
       -v v2_license_plate_system_paddleocr-models:/root/.paddlex \
       license-plate-system-v2:latest
```

## API

| Method | Path          | Description                                            |
|--------|---------------|--------------------------------------------------------|
| POST   | `/api/detect` | Upload a photo (multipart `file`), returns detection box + English/Nepali OCR text + cropped plate image (base64) |
| GET    | `/api/ip-camera` | Fetch a snapshot from the phone IP-Webcam (LAN camera) |

Example response of `/api/detect`:

```json
{
  "success": true,
  "message": "License plate detected",
  "english": "BA 2 PA 1234",
  "nepali": "बा २ प १२३४",
  "plate_image": "data:image/jpeg;base64,...",
  "box": { "x1": 1092, "y1": 2073, "x2": 2144, "y2": 2485 }
}
```

## Run locally without Docker (using the local venv)

The `.venv` folder is the Python 3.12 environment used to develop and test v2.
The venv pins `paddlepaddle==3.3.1` and `paddleocr==3.7.0`.

```bash
cd backend
../.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
```

## Notes

- **New recognition engine:** PaddleOCR 3.7 + PP-OCRv5 Devanagari model
  (`devanagari_PP-OCRv5_mobile_rec`). It recognises Nepali numerals (`०-९`)
  with ~0.99 confidence, where v1 (PP-OCRv4) misread them.
- **Required runtime setting:** `enable_mkldnn=False` in `services/ocr.py`.
  On CPU, PaddlePaddle 3.3.1 crashes with a PIR/onednn error
  (`ConvertPirAttribute2RuntimeAttribute not support`) if MKLDNN is enabled.
  Document-orientation / unwarping / textline-orientation are disabled because
  they add latency without helping plates.
- **OpenCV:** `opencv-contrib-python` is used (what PaddleOCR depends on).
  Do not install `opencv-python` alongside it (both provide `cv2`).
- The Docker image installs a **CPU-only PyTorch**; YOLO inference runs on CPU.
- **IP Webcam:** the browser never contacts the phone directly (modern browsers
  block private-network requests). All phone traffic is proxied through the
  backend (`/api/ip-camera` snapshot and `/api/ip-camera/video` live stream).
  To change the phone address, edit **only** `IP_WEBCAM_URL` in
  `backend/api/routes.py` (default `http://192.168.1.68:8080`) and run
  `docker compose up -d --build`.