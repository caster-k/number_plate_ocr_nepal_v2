import re

from paddleocr import (
    PaddleOCR
)

from services.image_processing import (
    preprocess_plate
)


# ============================================================
# PaddleOCR 3.x (PP-OCRv5) models
#
#   lang="ne"   -> detection: PP-OCRv5_server_det
#                  recogniser: devanagari_PP-OCRv5_mobile_rec
#   lang="en"   -> recogniser: en_PP-OCRv5_mobile_rec
#
# enable_mkldnn=False is REQUIRED on CPU: PaddlePaddle 3.3.x hits
# a PIR/onednn crash ("ConvertPirAttribute2RuntimeAttribute not
# support") when MKLDNN is on. Document orientation / unwarping /
# textline orientation are pointless for licence plates and just
# slow inference down, so they are disabled.
# ============================================================

_COMMON_ARGS = dict(
    use_doc_orientation_classify=False,
    use_doc_unwarping=False,
    use_textline_orientation=False,
    enable_mkldnn=False,
    device="cpu",
)

ocr_en = PaddleOCR(
    lang="en",
    **_COMMON_ARGS
)

ocr_np = PaddleOCR(
    lang="ne",
    **_COMMON_ARGS
)

# Only real Latin alphanumeric text belongs in the "english" field.
# When a Devanagari plate is fed to the "en" model it hallucinates
# pseudo-Latin garbage ("可22す", "384ε") - those tokens are dropped
# before they can pollute the output.
LATIN_TOKEN = re.compile(
    r"^[A-Za-z0-9][A-Za-z0-9 \.\-#/]*[A-Za-z0-9]$|^[A-Za-z0-9]$"
)

# Devanagari block (letters + numerals ०-९); the "en" model can
# never produce these, so any match proves the plate uses Nepali.
DEVANAGARI = re.compile(
    r"[\u0900-\u097F]"
)

ENGLISH_CONFIDENCE = 0.8
NEPALI_CONFIDENCE = 0.3


def _sorted_tokens(result, min_conf):

    """Flatten one PaddleOCR 3.x prediction into (row, col, text)

    sorted top-to-bottom, then left-to-right, so a single-line plate
    reads in the correct order instead of raw detection order.
    """

    tokens = []

    if not result:
        return tokens

    texts = result.get("rec_texts", [])
    scores = result.get("rec_scores", [])
    boxes = result.get("rec_boxes", [])

    for text, conf, box in zip(
        texts,
        scores,
        boxes
    ):

        if conf < min_conf:
            continue

        if box is not None and len(box) == 4:
            x1, y1, x2, y2 = box
        else:
            x1 = y1 = x2 = y2 = 0

        tokens.append(
            (min(y1, y2), min(x1, x2), text)
        )

    # Group boxes that share roughly the same row, then read columns
    # left-to-right within that row.
    tokens.sort(
        key=lambda t: (int(t[0] / 24), t[1])
    )

    return tokens


def _clean_token(text):

    """Drop stray dots/commas that recognizers append."""

    return text.strip(
        " .,;:|'\"`()"
    )


def read_plate(plate):

    processed = preprocess_plate(
        plate
    )

    # ========================================================
    # ENGLISH OCR
    # ========================================================

    en_results = list(
        ocr_en.predict(
            processed
        )
    )

    en_out = en_results[0] if en_results else None

    en_tokens = [
        token for token in _sorted_tokens(
            en_out,
            ENGLISH_CONFIDENCE
        )
        if LATIN_TOKEN.match(
            token[2]
        )
        and not DEVANAGARI.search(
            token[2]
        )
    ]

    # ========================================================
    # NEPALI OCR
    # ========================================================

    np_results = list(
        ocr_np.predict(
            processed
        )
    )

    np_out = np_results[0] if np_results else None

    np_tokens = [
        token for token in _sorted_tokens(
            np_out,
            NEPALI_CONFIDENCE
        )
        if token[2].strip()
    ]

    # If the Devanagari recognizer found Nepali script, the plate is
    # a Devanagari plate - the English channel only ever hallucinates
    # on those, so report no "english" text for them.
    is_devnagari_plate = any(
        DEVANAGARI.search(token[2])
        for token in np_tokens
    )

    english_text = []
    nepali_text = []

    if is_devnagari_plate:

        nepali_text = [
            _clean_token(token[2])
            for token in np_tokens
        ]

    else:

        english_text = [
            _clean_token(token[2])
            for token in en_tokens
        ]

        nepali_text = [
            _clean_token(token[2])
            for token in np_tokens
        ]

    return {
        "english": " ".join(
            english_text
        ),
        "nepali": " ".join(
            nepali_text
        ),
        "processed": processed
    }