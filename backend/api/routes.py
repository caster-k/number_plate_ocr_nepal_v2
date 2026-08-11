import cv2
import numpy as np
import requests
import base64

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException
)

from fastapi.responses import (
    Response,
    StreamingResponse
)

from services.detector import detect_plate
from services.ocr import read_plate


router = APIRouter()


# ============================================================
# IP WEBCAM
#
# The web UI must NOT contact the phone directly: modern
# browsers block private-network requests (CORS / Private
# Network Access). Every phone request is proxied through
# these two endpoints instead, so the browser only talks to
# this server (same origin). Change the IP in THIS file only.
# ============================================================

IP_WEBCAM_URL = "http://192.168.1.68:8080"


# ============================================================
# IP WEBCAM SNAPSHOT
# ============================================================

@router.get("/ip-camera")
def ip_camera():

    try:

        response = requests.get(
            f"{IP_WEBCAM_URL}/shot.jpg",
            timeout=10
        )

        response.raise_for_status()

        return Response(
            content=response.content,
            media_type="image/jpeg"
        )

    except requests.RequestException as e:

        raise HTTPException(
            status_code=503,
            detail=f"Could not connect to IP Webcam: {str(e)}"
        )


# ============================================================
# IP WEBCAM LIVE STREAM (relays the phone MJPEG feed)
# ============================================================

@router.get("/ip-camera/video")
def ip_camera_video():

    try:

        upstream = requests.get(
            f"{IP_WEBCAM_URL}/video",
            stream=True,
            timeout=(3, 10)
        )

        upstream.raise_for_status()

        def generator():

            try:

                for chunk in upstream.iter_content(
                    chunk_size=65536
                ):

                    if chunk:

                        yield chunk

            except requests.RequestException:

                # The phone stream can stall (timeouts, wifi hiccups,
                # the IP Webcam app pausing the feed). Stop forwarding
                # gracefully instead of letting the exception bubble up
                # and turn into a broken 500 response.
                return

            finally:

                upstream.close()

        media_type = upstream.headers.get(
            "Content-Type",
            "multipart/x-mixed-replace; boundary=--ipcamera"
        )

        return StreamingResponse(
            generator(),
            media_type=media_type
        )

    except requests.RequestException as e:

        raise HTTPException(
            status_code=503,
            detail=f"Could not connect to IP Webcam: {str(e)}"
        )


# ============================================================
# LICENSE PLATE DETECTION + OCR
# ============================================================

@router.post("/detect")
async def detect_license_plate(
    file: UploadFile = File(...)
):

    # ========================================================
    # READ IMAGE
    # ========================================================

    contents = await file.read()

    image_array = np.frombuffer(
        contents,
        dtype=np.uint8
    )

    image = cv2.imdecode(
        image_array,
        cv2.IMREAD_COLOR
    )

    if image is None:

        raise HTTPException(
            status_code=400,
            detail="Invalid image"
        )


    # ========================================================
    # YOLO DETECTION
    # ========================================================

    box = detect_plate(
        image
    )


    if box is None:

        return {

            "success": False,

            "message":
                "No license plate detected",

            "english":
                "",

            "nepali":
                "",

            "box":
                None,

            "plate_image":
                None
        }


    # ========================================================
    # BOUNDING BOX
    # ========================================================

    x1, y1, x2, y2 = map(
        int,
        box
    )


    # ========================================================
    # CROP LICENSE PLATE
    # ========================================================

    plate = image[
        y1:y2,
        x1:x2
    ]


    if plate.size == 0:

        raise HTTPException(
            status_code=400,
            detail="Invalid plate crop"
        )


    # ========================================================
    # ENCODE CROPPED PLATE
    # ========================================================

    success, encoded_plate = cv2.imencode(
        ".jpg",
        plate
    )


    if not success:

        raise HTTPException(
            status_code=500,
            detail="Could not encode plate image"
        )


    # ========================================================
    # CONVERT TO BASE64
    # ========================================================

    plate_base64 = base64.b64encode(
        encoded_plate.tobytes()
    ).decode(
        "utf-8"
    )


    # ========================================================
    # OCR
    # ========================================================

    ocr_result = read_plate(
        plate
    )


    # ========================================================
    # RESPONSE
    # ========================================================

    return {

        "success":
            True,

        "message":
            "License plate detected",

        "english":
            ocr_result.get(
                "english",
                ""
            ),

        "nepali":
            ocr_result.get(
                "nepali",
                ""
            ),

        "plate_image":
            f"data:image/jpeg;base64,{plate_base64}",

        "box": {

            "x1":
                x1,

            "y1":
                y1,

            "x2":
                x2,

            "y2":
                y2
        }

    }