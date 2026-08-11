from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from api.routes import router


app = FastAPI(
    title="Nepal License Plate OCR API",
    description="YOLO + PaddleOCR License Plate Detection",
    version="1.0.0"
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,

    allow_origins=[
        "*"
    ],

    allow_credentials=True,

    allow_methods=[
        "*"
    ],

    allow_headers=[
        "*"
    ]
)


# ============================================================
# ROUTES
# ============================================================

app.include_router(
    router,
    prefix="/api"
)


# ============================================================
# FRONTEND (served from the same URL)
# ============================================================

BASE_DIR = Path(__file__).parent.resolve()

app.mount(
    "/",
    StaticFiles(
        directory=BASE_DIR / "static",
        html=True
    ),
    name="static"
)