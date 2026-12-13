import { getState, saveEarScan, setEarScanFacingMode } from "../store.js";
import {
  CameraService,
  CameraServiceError,
  isCameraSupported
} from "../services/camera-service.js";

function getCameraErrorMessage(error) {
  if (error instanceof CameraServiceError) {
    return error.message;
  }
  if (error && error.name === "NotAllowedError") {
    return "Camera permission was denied or blocked. Allow camera access in your browser settings, or choose a photo with Gallery.";
  }
  if (error && error.name === "NotFoundError") {
    return "No camera was found on this device. Choose a photo with Gallery instead.";
  }
  if (error && error.name === "NotReadableError") {
    return "The camera is busy or unavailable. Close other camera apps, or choose a photo with Gallery.";
  }
  return "The camera could not start. You can retry or choose a photo with Gallery.";
}

export function renderCamera(root, { onCancel, onCaptured }) {
  const camera = new CameraService();
  const state = getState();
  let facingMode = state.earScan.facingMode;
  let isActive = true;
  let requestId = 0;
  let transitionTimer = 0;
  let streamIsActive = false;
  let orientationLocked = false;
  let orientationWarning = "";

  async function requestPortraitOrientationLock() {
    const orientation = window.screen && window.screen.orientation;
    if (orientationLocked || !orientation || typeof orientation.lock !== "function") {
      return;
    }

    try {
      await orientation.lock("portrait");
      orientationLocked = true;
      if (!isActive) {
        releasePortraitOrientationLock();
      }
    } catch (error) {
      orientationWarning = "Portrait lock is unavailable; keep the device upright. Camera framing remains unrotated.";
      console.info("QiFlow could not lock the camera screen to portrait.", error);
    }
  }

  function releasePortraitOrientationLock() {
    if (!orientationLocked) {
      return;
    }
    orientationLocked = false;
    const orientation = window.screen && window.screen.orientation;
    if (orientation && typeof orientation.unlock === "function") {
      try {
        orientation.unlock();
      } catch (error) {
        console.info("QiFlow could not release the camera screen orientation lock.", error);
      }
    }
  }

  root.classList.add("app-shell--camera");
  root.innerHTML = `
    <section class="camera-screen" aria-label="Ear scan camera">
      <video
        class="camera-video"
        id="camera-video"
        autoplay
        playsinline
        muted
        aria-label="Live camera preview"
        hidden
      ></video>

      <header class="camera-header">
        <button class="camera-cancel" id="cancel-camera" type="button" aria-label="Cancel and return to Scan Options">
          <span aria-hidden="true">←</span> Cancel
        </button>
        <span class="camera-brand">QiFlow PoC</span>
        <img class="camera-logo" src="./assets/icons/logo-mark.svg" alt="">
      </header>

      <p class="camera-step-pill">Step 3 of 4 <span aria-hidden="true">•</span> Ear Scan</p>
      <p class="visually-hidden" id="camera-status" role="status" aria-live="polite" aria-atomic="true"></p>
      <button class="camera-sample" id="use-sample-photo" type="button">
        Use sample photo
      </button>

      <div class="camera-fallback" id="camera-fallback" role="alert">
        <h1 class="camera-fallback__title" id="camera-fallback-title">Starting camera…</h1>
        <p class="camera-fallback__message" id="camera-fallback-message">
          Allow camera access, or choose a photo with Gallery.
        </p>
        <button class="button button--primary camera-retry" id="retry-camera" type="button" hidden>
          Retry camera
        </button>
      </div>

      <div class="camera-guide" aria-label="Ear alignment guidance">
        <h1 class="camera-guide__top-label">Ear Alignment Guide</h1>
        <img class="camera-guide__image" src="./assets/svg/ear-guide.svg" alt="">
        <div class="camera-guide__caption">
          <h2>Ear Alignment Guide</h2>
          <p>Align ear within the outline</p>
        </div>
      </div>

      <div class="camera-bottom-hints">
        <p class="camera-instruction">Keep ear fully visible <span aria-hidden="true">•</span> Ensure adequate lighting</p>
      </div>

      <input class="camera-file-input visually-hidden" id="gallery-input" type="file" accept="image/*">
      <nav class="camera-dock" aria-label="Camera controls">
        <button class="camera-control" id="open-gallery" type="button" aria-label="Choose a photo from Gallery">
          <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <path d="M5 9V5h17M9 13V9h17v18H9z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"></path>
            <circle cx="14" cy="15" r="2" fill="currentColor"></circle>
            <path d="m11 24 5-5 3 3 3-4 3 6z" fill="currentColor"></path>
          </svg>
          <span>Gallery</span>
        </button>

        <button class="camera-shutter" id="capture-photo" type="button" aria-label="Capture ear photo" disabled>
          <span aria-hidden="true"></span>
        </button>

        <button class="camera-control" id="swap-camera" type="button" aria-label="Switch camera" disabled>
          <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <path d="M4 12a12 12 0 0 1 21-4l2 2M28 20a12 12 0 0 1-21 4l-2-2M27 5v5h-5M5 27v-5h5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"></path>
            <rect x="10" y="12" width="12" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="2"></rect>
            <circle cx="16" cy="16.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"></circle>
          </svg>
          <span>Camera Swap</span>
        </button>
      </nav>
    </section>
  `;

  const video = root.querySelector("#camera-video");
  const fallback = root.querySelector("#camera-fallback");
  const fallbackTitle = root.querySelector("#camera-fallback-title");
  const fallbackMessage = root.querySelector("#camera-fallback-message");
  const retryButton = root.querySelector("#retry-camera");
  const status = root.querySelector("#camera-status");
  const galleryInput = root.querySelector("#gallery-input");
  const captureButton = root.querySelector("#capture-photo");
  const swapButton = root.querySelector("#swap-camera");
  const sampleButton = root.querySelector("#use-sample-photo");
  const galleryButton = root.querySelector("#open-gallery");

  function showFallback(title, message, canRetry) {
    if (!isActive) {
      return;
    }
    streamIsActive = false;
    video.hidden = true;
    captureButton.disabled = true;
    swapButton.disabled = true;
    fallbackTitle.textContent = title;
    fallbackMessage.textContent = message;
    retryButton.hidden = !canRetry;
    fallback.hidden = false;
    status.textContent = `${title} ${message}`;
  }

  function showCameraReady() {
    if (!isActive) {
      return;
    }
    streamIsActive = true;
    video.hidden = false;
    captureButton.disabled = false;
    swapButton.disabled = false;
    fallback.hidden = true;
    status.textContent = `Camera is ready. Align your ear within the guide.${orientationWarning ? ` ${orientationWarning}` : ""}`;
  }

  async function startCamera() {
    const thisRequestId = ++requestId;
    retryButton.disabled = true;
    showFallback("Starting camera…", "Allow camera access, or choose a photo with Gallery.", false);
    try {
      await requestPortraitOrientationLock();
      if (!isActive || thisRequestId !== requestId) {
        return;
      }
      await camera.startCamera(video, facingMode);
      if (!isActive || thisRequestId !== requestId) {
        camera.stopCamera();
        return;
      }
      showCameraReady();
    } catch (error) {
      if (!isActive || thisRequestId !== requestId) {
        return;
      }
      showFallback("Camera unavailable", getCameraErrorMessage(error), isCameraSupported());
    } finally {
      retryButton.disabled = false;
    }
  }

  function saveCapture(imageDataUrl, sourceType) {
    camera.stopCamera();
    streamIsActive = false;
    captureButton.disabled = true;
    swapButton.disabled = true;

    const result = saveEarScan({
      imageDataUrl,
      sourceType,
      facingMode,
      capturedAt: new Date().toISOString()
    });

    if (result.persisted) {
      status.textContent = "Photo saved. Opening ear analysis.";
      onCaptured();
      return;
    }

    showFallback(
      "Photo captured, but not saved",
      "This photo is available for this session only. Reloading may lose it. Opening analysis…",
      false
    );
    fallback.classList.add("camera-fallback--warning");
    transitionTimer = window.setTimeout(() => {
      if (isActive) {
        onCaptured();
      }
    }, 1600);
  }

  async function handleGallerySelection(file) {
    const thisRequestId = ++requestId;
    camera.stopCamera();
    streamIsActive = false;
    captureButton.disabled = true;
    swapButton.disabled = true;
    retryButton.disabled = true;
    showFallback("Loading photo…", "Preparing the selected photo.", false);
    try {
      const imageDataUrl = await camera.normalizeGalleryFile(file);
      if (isActive && thisRequestId === requestId) {
        saveCapture(imageDataUrl, "gallery");
      }
    } catch (error) {
      if (isActive && thisRequestId === requestId) {
        showFallback("Photo could not be loaded", getCameraErrorMessage(error), isCameraSupported());
      }
    } finally {
      retryButton.disabled = false;
    }
  }

  async function handleSamplePhoto() {
    const thisRequestId = ++requestId;
    camera.stopCamera();
    streamIsActive = false;
    captureButton.disabled = true;
    swapButton.disabled = true;
    sampleButton.disabled = true;
    galleryButton.disabled = true;
    retryButton.disabled = true;
    showFallback("Loading sample photo…", "Preparing the local PoC test image.", false);
    try {
      const response = await fetch("./assets/ear-photo-placeholder-istockphoto-353x457.jpg");
      if (!response.ok) {
        throw new CameraServiceError(
          "sample-load-failed",
          `The sample photo could not be loaded (HTTP ${response.status}).`
        );
      }
      const imageBlob = await response.blob();
      if (!imageBlob.type.startsWith("image/")) {
        throw new CameraServiceError("invalid-sample", "The sample asset is not an image.");
      }
      const imageDataUrl = await camera.normalizeGalleryFile(imageBlob);
      if (isActive && thisRequestId === requestId) {
        saveCapture(imageDataUrl, "sample");
      }
    } catch (error) {
      if (isActive && thisRequestId === requestId) {
        showFallback("Sample photo unavailable", getCameraErrorMessage(error), isCameraSupported());
      }
    } finally {
      retryButton.disabled = false;
      sampleButton.disabled = false;
      galleryButton.disabled = false;
    }
  }

  function handlePageHide() {
    isActive = false;
    requestId += 1;
    camera.stopCamera();
    releasePortraitOrientationLock();
  }

  root.querySelector("#cancel-camera").addEventListener("click", () => {
    camera.stopCamera();
    onCancel();
  });

  galleryButton.addEventListener("click", () => {
    galleryInput.click();
  });
  sampleButton.addEventListener("click", () => {
    void handleSamplePhoto();
  });

  galleryInput.addEventListener("change", () => {
    const file = galleryInput.files && galleryInput.files[0];
    galleryInput.value = "";
    if (file) {
      void handleGallerySelection(file);
    }
  });

  captureButton.addEventListener("click", () => {
    if (!streamIsActive) {
      return;
    }
    try {
      const imageDataUrl = camera.captureFrame(video);
      saveCapture(imageDataUrl, "camera");
    } catch (error) {
      showFallback("Photo could not be captured", getCameraErrorMessage(error), isCameraSupported());
    }
  });

  swapButton.addEventListener("click", async () => {
    const thisRequestId = ++requestId;
    swapButton.disabled = true;
    captureButton.disabled = true;
    status.textContent = "Switching camera.";
    try {
      const switched = await camera.switchCamera(video, facingMode);
      if (!isActive || thisRequestId !== requestId) {
        camera.stopCamera();
        return;
      }
      facingMode = switched.facingMode;
      setEarScanFacingMode(facingMode);
      showCameraReady();
    } catch (error) {
      if (isActive) {
        showFallback("Camera unavailable", getCameraErrorMessage(error), isCameraSupported());
      }
    }
  });

  retryButton.addEventListener("click", () => {
    void startCamera();
  });

  window.addEventListener("pagehide", handlePageHide);

  if (isCameraSupported()) {
    void startCamera();
  } else {
    showFallback(
      "Live camera unavailable",
      getCameraErrorMessage(new CameraServiceError(
        window.isSecureContext ? "camera-unavailable" : "insecure-context",
        window.isSecureContext
          ? "This browser does not provide camera access. Choose a photo with Gallery."
          : "Camera access requires HTTPS or localhost. You can still choose a photo with Gallery."
      )),
      false
    );
  }

  return () => {
    isActive = false;
    requestId += 1;
    window.clearTimeout(transitionTimer);
    window.removeEventListener("pagehide", handlePageHide);
    camera.stopCamera();
    releasePortraitOrientationLock();
    root.classList.remove("app-shell--camera");
  };
}
