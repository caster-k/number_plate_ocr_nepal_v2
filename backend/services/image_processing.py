import cv2


# Minimum plate-text height fed to PaddleOCR.
# The DB text detector misses glyphs when the text is too small.
TARGET_HEIGHT = 180

# Some photos crop the plate tightly; cap the upscale to avoid huge inputs.
MAX_SCALE = 8.0


def preprocess_plate(plate):

    # --------------------------------------------------------
    # UPSCALE
    #
    # A fixed 4x resize is unpredictable: a small crop stays too
    # small for PaddleOCR, while a big crop blows up unnecessarily.
    # Instead, upscale so the plate text is always tall enough,
    # and reduce huge plates that would slow inference.
    # --------------------------------------------------------

    h, w = plate.shape[:2]

    scale = TARGET_HEIGHT / h

    scale = min(
        max(scale, 1.0),
        MAX_SCALE
    )

    if scale != 1.0:

        plate = cv2.resize(
            plate,
            None,
            fx=scale,
            fy=scale,
            interpolation=cv2.INTER_CUBIC
        )

    # --------------------------------------------------------
    # CONTRAST (kept as COLOR)
    #
    # CLAHE evens out lighting/shadow without destroying strokes.
    # It is applied to the L channel in LAB so the image stays a
    # full-colour, 3-channel input. The previous version flattened
    # the plate to OTSU black-and-white - that destroyed thin
    # Devanagari strokes (some plates returned nothing at all) and
    # consistently hurt the Devanagari recognizer.
    # --------------------------------------------------------

    lab = cv2.cvtColor(
        plate,
        cv2.COLOR_BGR2LAB
    )

    l_channel, a_channel, b_channel = cv2.split(lab)

    clahe = cv2.createCLAHE(
        clipLimit=3.0,
        tileGridSize=(8, 8)
    )

    enhanced_l = clahe.apply(l_channel)

    enhanced_lab = cv2.merge(
        (enhanced_l, a_channel, b_channel)
    )

    return cv2.cvtColor(
        enhanced_lab,
        cv2.COLOR_LAB2BGR
    )