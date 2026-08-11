# Nepal License Plate OCR (v2) - Docker image
# Python 3.12 slim + CPU-only PyTorch + PaddlePaddle 3.3 + PaddleOCR 3.7

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# Runtime libraries needed by PaddlePaddle / OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
        libgomp1 \
        libglib2.0-0 \
        libgl1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# CPU-only PyTorch (used by Ultralytics YOLO for inference)
RUN pip install --no-cache-dir \
        --index-url https://download.pytorch.org/whl/cpu \
        torch==2.5.1 torchvision==0.20.1

# Remaining server dependencies (pinned to the tested venv versions)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Application code (main.py, api/, services/, models/best.pt, static/)
COPY backend ./backend

# The server is run from the backend dir so that
# services/detector.py finds models/best.pt (relative path)
WORKDIR /app/backend

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]