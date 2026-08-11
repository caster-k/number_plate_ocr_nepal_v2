// ============================================================
// ELEMENTS
// ============================================================

const video =
    document.getElementById("camera");

const ipCamera =
    document.getElementById("ipCamera");

const canvas =
    document.getElementById("canvas");

const cameraSource =
    document.getElementById("cameraSource");

const cameraFacingContainer =
    document.getElementById("cameraFacingContainer");

const cameraFacing =
    document.getElementById("cameraFacing");

const startCameraButton =
    document.getElementById("startCamera");

const stopCameraButton =
    document.getElementById("stopCamera");

const captureButton =
    document.getElementById("capture");

const capturedImage =
    document.getElementById("capturedImage");

const plateImage =
    document.getElementById("plateImage");

const englishResult =
    document.getElementById("englishResult");

const nepaliResult =
    document.getElementById("nepaliResult");

const status =
    document.getElementById("status");

const cameraPlaceholder =
    document.getElementById("cameraPlaceholder");


// ============================================================
// SETTINGS
// ============================================================

// Same-origin FastAPI backend
const API_URL =
    "";


// Front/back camera facing mode mapping
const facingMap = {

    auto: "auto",

    front: "user",

    back: "environment"

};


// ============================================================
// IP WEBCAM
//
// All phone camera traffic goes through the FastAPI backend
// (/api/ip-camera + /api/ip-camera/video) so the browser never
// contacts the phone directly. The phone address is set in
// backend/api/routes.py (IP_WEBCAM_URL) — THIS FILE needs no
// change when the phone IP changes.
// ============================================================


// ============================================================
// VARIABLES
// ============================================================

let stream = null;

let cameraRunning = false;


// ============================================================
// INITIAL STATE
// ============================================================

video.style.display =
    "none";

ipCamera.style.display =
    "none";

cameraPlaceholder.style.display =
    "flex";

captureButton.disabled =
    true;

stopCameraButton.disabled =
    true;

cameraFacingContainer.style.display =
    cameraSource.value === "laptop"
        ? "block"
        : "none";


// ============================================================
// CAMERA SOURCE CHANGE
// ============================================================

cameraSource.addEventListener(
    "change",
    function () {

        stopCamera();

        status.textContent =
            "Camera stopped. Press Start Camera.";

        cameraFacingContainer.style.display =
            cameraSource.value === "laptop"
                ? "block"
                : "none";

    }
);

// ============================================================
// CAMERA FACING CHANGE
// ============================================================

cameraFacing.addEventListener(
    "change",
    async function () {

        if (
            cameraRunning
        ) {

            await startCameraButton.click();

        }

    }
);


// ============================================================
// START CAMERA BUTTON
// ============================================================

startCameraButton.addEventListener(
    "click",
    async function () {

        const source =
            cameraSource.value;


        // Stop anything already running
        stopCamera();


        if (
            source === "ipwebcam"
        ) {

            await startIPWebcam();

        }

        else if (
            source === "laptop"
        ) {

            await startLaptopCamera();

        }

    }
);


// ============================================================
// START PHONE IP WEBCAM
// ============================================================

async function startIPWebcam() {

    status.textContent =
        "Connecting to phone camera...";


    try {

        console.log(
            "Connecting to:",
            `${API_URL}/api/ip-camera`
        );


        // ----------------------------------------------------
        // Test phone camera (proxied through the backend)
        // ----------------------------------------------------

        const response =
            await fetch(
                `${API_URL}/api/ip-camera`,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );


        if (!response.ok) {

            throw new Error(
                `Phone returned HTTP ${response.status}`
            );

        }


        console.log(
            "Phone camera connection successful."
        );


        // ----------------------------------------------------
        // Show live phone camera
        // ----------------------------------------------------

        ipCamera.src =
            `${API_URL}/api/ip-camera/video`;


        ipCamera.style.display =
            "block";

        video.style.display =
            "none";

        cameraPlaceholder.style.display =
            "none";


        // ----------------------------------------------------
        // Camera state
        // ----------------------------------------------------

        cameraRunning =
            true;

        captureButton.disabled =
            false;

        stopCameraButton.disabled =
            false;

        startCameraButton.disabled =
            true;


        status.textContent =
            "Phone camera running";


    }

    catch (error) {

        console.error(
            "IP Webcam error:",
            error
        );


        cameraRunning =
            false;

        captureButton.disabled =
            true;

        stopCameraButton.disabled =
            true;

        startCameraButton.disabled =
            false;


        status.textContent =
            "Could not connect to phone camera.";

    }

}


// ============================================================
// PHONE CAMERA STREAM ERROR
// ============================================================

ipCamera.addEventListener(
    "error",
    function () {

        console.error(
            "Phone camera stream failed."
        );


        if (
            cameraRunning
        ) {

            status.textContent =
                "Phone camera stream could not be opened.";

        }

    }
);


// ============================================================
// START LAPTOP CAMERA
// ============================================================

async function startLaptopCamera() {

    status.textContent =
        "Starting laptop camera...";


    try {

        // ----------------------------------------------------
        // Check browser camera support
        // ----------------------------------------------------

        if (
            !navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia
        ) {

            throw new Error(
                "Camera API not supported."
            );

        }


        // ----------------------------------------------------
        // Get browser camera (respect front/back/auto choice)
        // ----------------------------------------------------

        const facingMode =
            facingMap[cameraFacing.value];


        const videoConstraints =
            facingMode === "auto"
                ? true
                : { facingMode: { ideal: facingMode } };


        stream =
            await navigator.mediaDevices.getUserMedia({

                video: videoConstraints,

                audio: false

            });


        // ----------------------------------------------------
        // Connect stream to video
        // ----------------------------------------------------

        video.srcObject =
            stream;


        video.style.display =
            "block";

        ipCamera.style.display =
            "none";

        cameraPlaceholder.style.display =
            "none";


        await video.play();


        // ----------------------------------------------------
        // Camera state
        // ----------------------------------------------------

        cameraRunning =
            true;

        captureButton.disabled =
            false;

        stopCameraButton.disabled =
            false;

        startCameraButton.disabled =
            true;


        status.textContent =
            "Laptop camera running";


        console.log(
            "Laptop camera started."
        );

    }

    catch (error) {

        console.error(
            "Laptop camera error:",
            error
        );


        cameraRunning =
            false;

        captureButton.disabled =
            true;

        stopCameraButton.disabled =
            true;

        startCameraButton.disabled =
            false;


        status.textContent =
            "Could not access laptop camera.";

    }

}


// ============================================================
// STOP BUTTON
// ============================================================

stopCameraButton.addEventListener(
    "click",
    function () {

        stopCamera();

    }
);


// ============================================================
// STOP CAMERA
// ============================================================

function stopCamera() {

    console.log(
        "Stopping camera..."
    );


    // --------------------------------------------------------
    // Stop laptop camera
    // --------------------------------------------------------

    if (
        stream !== null
    ) {

        stream
            .getTracks()
            .forEach(
                function (track) {

                    track.stop();

                }
            );

        stream =
            null;

    }


    // --------------------------------------------------------
    // Clear laptop video
    // --------------------------------------------------------

    video.pause();

    video.srcObject =
        null;


    // --------------------------------------------------------
    // Clear phone camera
    // --------------------------------------------------------

    ipCamera.src =
        "";


    // --------------------------------------------------------
    // Hide cameras
    // --------------------------------------------------------

    video.style.display =
        "none";

    ipCamera.style.display =
        "none";

    cameraPlaceholder.style.display =
        "flex";


    // --------------------------------------------------------
    // Reset state
    // --------------------------------------------------------

    cameraRunning =
        false;

    captureButton.disabled =
        true;

    stopCameraButton.disabled =
        true;

    startCameraButton.disabled =
        false;


    status.textContent =
        "Camera stopped";

}


// ============================================================
// CAPTURE BUTTON
// ============================================================

captureButton.addEventListener(
    "click",
    async function () {

        if (
            !cameraRunning
        ) {

            status.textContent =
                "Please start the camera first.";

            return;

        }


        const source =
            cameraSource.value;


        console.log(
            "Capture source:",
            source
        );


        if (
            source === "ipwebcam"
        ) {

            await capturePhoneImage();

        }

        else if (
            source === "laptop"
        ) {

            await captureLaptopImage();

        }

    }
);


// ============================================================
// CAPTURE PHONE IMAGE
// ============================================================

async function capturePhoneImage() {

    status.textContent =
        "Capturing phone camera image...";


    try {

        console.log(
            "Getting snapshot from:",
            `${API_URL}/api/ip-camera`
        );


        // ----------------------------------------------------
        // Get fresh snapshot via the backend proxy
        // ----------------------------------------------------

        const response =
            await fetch(
                `${API_URL}/api/ip-camera`,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );


        if (!response.ok) {

            throw new Error(
                `Phone returned HTTP ${response.status}`
            );

        }


        // ----------------------------------------------------
        // Convert response to Blob
        // ----------------------------------------------------

        const blob =
            await response.blob();


        console.log(
            "Phone image size:",
            blob.size,
            "bytes"
        );


        if (
            !blob ||
            blob.size === 0
        ) {

            throw new Error(
                "Phone returned an empty image."
            );

        }


        // ----------------------------------------------------
        // Show captured image
        // ----------------------------------------------------

        const imageURL =
            URL.createObjectURL(
                blob
            );


        capturedImage.src =
            imageURL;

        capturedImage.style.display =
            "block";


        // ----------------------------------------------------
        // Send original JPEG directly to FastAPI
        //
        // No canvas is needed for phone.
        // ----------------------------------------------------

        await sendImageToBackend(
            blob
        );


    }

    catch (error) {

        console.error(
            "Phone capture error:",
            error
        );


        status.textContent =
            "Could not capture phone camera image.";

    }

}


// ============================================================
// CAPTURE LAPTOP IMAGE
// ============================================================

async function captureLaptopImage() {

    status.textContent =
        "Capturing laptop camera image...";


    try {

        // ----------------------------------------------------
        // Make sure video is ready
        // ----------------------------------------------------

        if (
            video.videoWidth === 0 ||
            video.videoHeight === 0
        ) {

            throw new Error(
                "Laptop camera is not ready."
            );

        }


        // ----------------------------------------------------
        // Set canvas size
        // ----------------------------------------------------

        canvas.width =
            video.videoWidth;

        canvas.height =
            video.videoHeight;


        // ----------------------------------------------------
        // Draw camera frame
        // ----------------------------------------------------

        const context =
            canvas.getContext(
                "2d"
            );


        context.clearRect(
            0,
            0,
            canvas.width,
            canvas.height
        );


        context.drawImage(
            video,
            0,
            0,
            canvas.width,
            canvas.height
        );


        // ----------------------------------------------------
        // Show captured image
        // ----------------------------------------------------

        const imageData =
            canvas.toDataURL(
                "image/jpeg",
                0.95
            );


        capturedImage.src =
            imageData;

        capturedImage.style.display =
            "block";


        // ----------------------------------------------------
        // Convert to Blob
        // ----------------------------------------------------

        canvas.toBlob(
            async function (blob) {

                if (
                    !blob
                ) {

                    status.textContent =
                        "Could not create image.";

                    return;

                }


                await sendImageToBackend(
                    blob
                );

            },
            "image/jpeg",
            0.95
        );


    }

    catch (error) {

        console.error(
            "Laptop capture error:",
            error
        );


        status.textContent =
            "Could not capture laptop camera image.";

    }

}


// ============================================================
// SEND IMAGE TO FASTAPI
// ============================================================

async function sendImageToBackend(
    imageBlob
) {

    status.textContent =
        "Detecting license plate...";


    // --------------------------------------------------------
    // Clear previous OCR results
    // --------------------------------------------------------

    englishResult.textContent =
        "-";

    nepaliResult.textContent =
        "-";


    // --------------------------------------------------------
    // Clear previous plate image
    // --------------------------------------------------------

    plateImage.src =
        "";

    plateImage.style.display =
        "none";


    // --------------------------------------------------------
    // Create FormData
    // --------------------------------------------------------

    const formData =
        new FormData();


    formData.append(
        "file",
        imageBlob,
        "license_plate.jpg"
    );


    try {

        console.log(
            "Sending image to FastAPI..."
        );


        // ----------------------------------------------------
        // Send image
        // ----------------------------------------------------

        const response =
            await fetch(
                `${API_URL}/api/detect`,
                {
                    method: "POST",
                    body: formData
                }
            );


        console.log(
            "FastAPI response status:",
            response.status
        );


        // ----------------------------------------------------
        // HTTP error
        // ----------------------------------------------------

        if (
            !response.ok
        ) {

            const errorText =
                await response.text();


            console.error(
                "FastAPI error:",
                errorText
            );


            status.textContent =
                `Backend error: ${response.status}`;

            return;

        }


        // ----------------------------------------------------
        // Read JSON
        // ----------------------------------------------------

        const data =
            await response.json();


        console.log(
            "FastAPI data:",
            data
        );


        // ====================================================
        // NO PLATE DETECTED
        // ====================================================

        if (
            !data.success
        ) {

            status.textContent =
                data.message ||
                "No license plate detected.";

            englishResult.textContent =
                "-";

            nepaliResult.textContent =
                "-";

            return;

        }


        // ====================================================
        // ENGLISH OCR
        // ====================================================

        englishResult.textContent =
            data.english ||
            "No English text detected";


        // ====================================================
        // NEPALI OCR
        // ====================================================

        nepaliResult.textContent =
            data.nepali ||
            "No Nepali text detected";


        // ====================================================
        // LICENSE PLATE IMAGE
        // ====================================================

        if (
            data.plate_image
        ) {

            plateImage.src =
                data.plate_image;

            plateImage.style.display =
                "block";

        }


        // ====================================================
        // SUCCESS
        // ====================================================

        status.textContent =
            "License plate detected successfully.";


        console.log(
            "YOLO Box:",
            data.box
        );


        console.log(
            "English OCR:",
            data.english
        );


        console.log(
            "Nepali OCR:",
            data.nepali
        );

    }

    catch (error) {

        console.error(
            "Backend connection error:",
            error
        );


        status.textContent =
            "Could not connect to FastAPI backend.";

    }

}
