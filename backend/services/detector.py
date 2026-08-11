from ultralytics import YOLO
import numpy as np


MODEL_PATH = "models/best.pt"


model = YOLO(MODEL_PATH)


def detect_plate(image):

    results = model(
        image,
        conf=0.5
    )

    boxes = (
        results[0]
        .boxes
        .xyxy
        .cpu()
        .numpy()
    )

    if len(boxes) == 0:
        return None

    # Use first detected plate
    x1, y1, x2, y2 = map(
        int,
        boxes[0]
    )

    h, w = image.shape[:2]

    x1 = max(0, x1)
    y1 = max(0, y1)

    x2 = min(w, x2)
    y2 = min(h, y2)

    return x1, y1, x2, y2