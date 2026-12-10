const MAX_IMAGE_DIMENSION = 1280;
const JPEG_QUALITY = 0.85;

export class CameraServiceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "CameraServiceError";
    this.code = code;
  }
}

function getOutputDimensions(width, height) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new CameraServiceError("invalid-image", "The selected image has no usable dimensions.");
  }

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

function createJpegDataUrl(source, width, height) {
  const dimensions = getOutputDimensions(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new CameraServiceError("canvas-unavailable", "Image processing is unavailable in this browser.");
  }

  context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
  const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  if (!dataUrl.startsWith("data:image/jpeg;base64,")) {
    throw new CameraServiceError("image-encoding-failed", "The image could not be converted to JPEG.");
  }
  return dataUrl;
}

function decodeImageElement(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new CameraServiceError("image-decode-failed", "This image could not be opened. Try a JPEG or PNG photo."));
    };
    image.src = objectUrl;
  });
}

export function isCameraSupported() {
  return Boolean(
    window.isSecureContext &&
    navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === "function"
  );
}

export class CameraService {
  constructor() {
    this.stream = null;
    this.videoElement = null;
  }

  async startCamera(videoElement, facingMode) {
    if (!videoElement || typeof videoElement.play !== "function") {
      throw new TypeError("A video element is required to start the camera.");
    }
    if (facingMode !== "environment" && facingMode !== "user") {
      throw new RangeError(`Unsupported camera facing mode: ${facingMode}`);
    }
    if (!window.isSecureContext) {
      throw new CameraServiceError(
        "insecure-context",
        "Camera access requires HTTPS or localhost. You can still choose a photo with Gallery."
      );
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      throw new CameraServiceError(
        "camera-unavailable",
        "Live camera access is not available in this browser. You can still choose a photo with Gallery."
      );
    }

    this.stopCamera();

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facingMode } }
      });
      this.stream = stream;
      this.videoElement = videoElement;
      videoElement.muted = true;
      videoElement.playsInline = true;
      videoElement.autoplay = true;
      videoElement.srcObject = stream;
      await videoElement.play();
      return stream;
    } catch (error) {
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
      }
      this.stopCamera();
      throw error;
    }
  }

  stopCamera() {
    const stream = this.stream;
    const videoElement = this.videoElement;
    this.stream = null;
    this.videoElement = null;

    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    if (videoElement && videoElement.srcObject === stream) {
      videoElement.pause();
      videoElement.srcObject = null;
    }
  }

  async switchCamera(videoElement, facingMode) {
    const nextFacingMode = facingMode === "environment" ? "user" : "environment";
    this.stopCamera();
    const stream = await this.startCamera(videoElement, nextFacingMode);
    return { stream, facingMode: nextFacingMode };
  }

  captureFrame(videoElement) {
    if (
      !videoElement ||
      videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      videoElement.videoWidth === 0 ||
      videoElement.videoHeight === 0
    ) {
      throw new CameraServiceError("camera-not-ready", "Wait for the camera preview before taking a photo.");
    }

    return createJpegDataUrl(videoElement, videoElement.videoWidth, videoElement.videoHeight);
  }

  async normalizeGalleryFile(file) {
    if (!file || typeof file.type !== "string" || (file.type && !file.type.startsWith("image/"))) {
      throw new CameraServiceError("invalid-file", "Choose an image file to continue.");
    }

    if (typeof createImageBitmap === "function") {
      let bitmap;
      try {
        bitmap = await createImageBitmap(file);
        return createJpegDataUrl(bitmap, bitmap.width, bitmap.height);
      } catch (error) {
        if (error instanceof CameraServiceError) {
          throw error;
        }
        throw new CameraServiceError("image-decode-failed", "This image could not be opened. Try a JPEG or PNG photo.");
      } finally {
        if (bitmap) {
          bitmap.close();
        }
      }
    }

    const image = await decodeImageElement(file);
    return createJpegDataUrl(image, image.naturalWidth, image.naturalHeight);
  }
}
