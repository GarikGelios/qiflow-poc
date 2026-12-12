import {
  getState,
  isValidEarScanImageDataUrl,
  setEarZoneVerified
} from "../store.js";
import { earZones } from "../data/ear-zones.js";

function renderStepper() {
  return `
    <div class="stepper analysis-stepper" aria-label="Progress: step 3 of 4">
      <span class="stepper__label">Step 3 of 4</span>
      <div class="stepper__track" aria-hidden="true">
        <span class="stepper__dot stepper__dot--complete">✓</span>
        <span class="stepper__segment stepper__segment--complete"></span>
        <span class="stepper__dot stepper__dot--complete">✓</span>
        <span class="stepper__segment stepper__segment--complete"></span>
        <span class="stepper__dot" aria-current="step"></span>
        <span class="stepper__segment"></span>
        <span class="stepper__dot"></span>
      </div>
    </div>
  `;
}

function renderMarker(zone, verified) {
  const labelClass = `analysis-marker--${zone.labelSide}`;
  return `
    <button
      class="analysis-marker ${labelClass}${verified ? " is-verified" : ""}"
      type="button"
      style="--marker-x: ${zone.position.x}%; --marker-y: ${zone.position.y}%"
      data-zone-id="${zone.id}"
      aria-label="Toggle verification for ${zone.id}, ${zone.zone}"
      aria-pressed="${verified}"
    >
      <span class="analysis-marker__ring" aria-hidden="true">
        <span class="analysis-marker__check"${verified ? "" : " hidden"}>✓</span>
      </span>
      <span class="analysis-marker__label" aria-hidden="true">${zone.id}</span>
    </button>
  `;
}

function renderZoneRow(zone, verified) {
  return `
    <button
      class="analysis-zone-row${verified ? " is-verified" : ""}"
      type="button"
      data-zone-id="${zone.id}"
      aria-label="${zone.id}, ${zone.zone}. ${zone.characteristic}. Mapped to ${zone.organs.join(", ")}."
      aria-pressed="${verified}"
    >
      <span class="analysis-zone-row__copy">
        <span class="analysis-zone-row__title">${zone.id} <span aria-hidden="true">•</span> ${zone.zone}</span>
        <span class="analysis-zone-row__detail">${zone.characteristic} <span aria-hidden="true">•</span> Mapped: ${zone.organs.join(", ")}</span>
      </span>
      <span class="analysis-zone-row__check" aria-hidden="true">${verified ? "✓" : ""}</span>
    </button>
  `;
}

function renderPhoto(state) {
  if (!isValidEarScanImageDataUrl(state.earScan.imageDataUrl)) {
    return `
      <section class="analysis-empty card" aria-labelledby="analysis-empty-title">
        <h2 id="analysis-empty-title">No ear photo yet</h2>
        <p>Capture a photo or choose one from Gallery to view the simulated annotations.</p>
        <button class="button button--primary" id="open-analysis-camera" type="button">
          Open camera or Gallery
        </button>
      </section>
    `;
  }

  const verifiedZoneIds = new Set(state.earScan.verifiedZoneIds);
  return `
    <figure class="analysis-photo-card">
      <div class="analysis-photo-stage">
        <div class="analysis-photo-frame" id="analysis-photo-frame">
          <img
            class="analysis-photo"
            id="analysis-photo"
            alt="Selected photo with illustrative, simulated ear-zone annotations"
          >
          <div class="analysis-markers" aria-label="Simulated ear-zone markers">
            ${earZones.map((zone) => renderMarker(zone, verifiedZoneIds.has(zone.id))).join("")}
          </div>
        </div>
      </div>
      <figcaption class="analysis-photo-disclaimer">
        Simulated PoC annotations only; markers are illustrative and are not generated from the photo.
      </figcaption>
      <p class="analysis-image-error" id="analysis-image-error" role="alert" hidden>
        This saved photo could not be displayed. Retake it or choose another image.
      </p>
    </figure>
  `;
}

export function renderAnalysis(root, { onBack, onRetake, onConfirm, onOpenCamera }) {
  const state = getState();
  const hasPhoto = isValidEarScanImageDataUrl(state.earScan.imageDataUrl);
  root.innerHTML = `
    <header class="app-header diagnoses-header analysis-header">
      <button class="back-button" id="analysis-back" type="button" aria-label="Back to camera">
        <span aria-hidden="true">←</span>
      </button>
      <a class="app-brand" href="#/intake" aria-label="QiFlow PoC home">
        <span>QiFlow PoC</span>
      </a>
      <img class="app-brand__mark" src="./assets/icons/logo-mark.svg" alt="">
    </header>

    <section class="screen-layout analysis-screen" aria-labelledby="analysis-title">
      ${renderStepper()}
      <div class="analysis-heading">
        <h1 id="analysis-title">Ear Analysis</h1>
        <p>Characteristic Verification</p>
      </div>

      ${renderPhoto(state)}

      ${hasPhoto ? `
        <section class="analysis-zones" aria-labelledby="analysis-zones-title">
          <h2 class="analysis-zones__heading" id="analysis-zones-title">
            Detected Characteristics &amp; Organs (Tap to Verify)
          </h2>
          <div class="analysis-zone-list" role="group" aria-label="Simulated characteristics and organ mappings">
            ${earZones.map((zone) =>
              renderZoneRow(zone, state.earScan.verifiedZoneIds.includes(zone.id))
            ).join("")}
          </div>
        </section>
      ` : ""}

      <p class="analysis-status visually-hidden" id="analysis-status" role="status" aria-live="polite" aria-atomic="true"></p>

      <div class="screen-actions analysis-actions">
        ${hasPhoto ? `
          <button class="button button--primary" id="confirm-analysis" type="button">
            Confirm &amp; View Meridian Map <span aria-hidden="true">→</span>
          </button>
          <button class="analysis-retake" id="retake-photo" type="button">Retake photo</button>
        ` : ""}
        <p class="prototype-note">Prototype • Non-Advisory Flow</p>
      </div>
    </section>
  `;

  root.querySelector("#analysis-back").addEventListener("click", onBack);

  const openCameraButton = root.querySelector("#open-analysis-camera");
  if (openCameraButton) {
    openCameraButton.addEventListener("click", onOpenCamera);
  }

  const image = root.querySelector("#analysis-photo");
  if (image) {
    image.src = state.earScan.imageDataUrl;
    image.addEventListener("error", () => {
      root.querySelector("#analysis-photo-frame").hidden = true;
      root.querySelector("#analysis-image-error").hidden = false;
      root.querySelector(".analysis-zones").hidden = true;
      root.querySelector("#confirm-analysis").hidden = true;
      root.querySelector("#analysis-status").textContent =
        "The saved photo could not be displayed. Retake it or choose another image.";
    }, { once: true });
  }

  const status = root.querySelector("#analysis-status");
  function setZoneHighlight(zoneId, highlighted) {
    for (const control of root.querySelectorAll("[data-zone-id]")) {
      if (control.dataset.zoneId === zoneId) {
        control.classList.toggle("is-highlighted", highlighted);
      }
    }
  }

  function updateZoneControls(zoneId, verified) {
    for (const control of root.querySelectorAll("[data-zone-id]")) {
      if (control.dataset.zoneId !== zoneId) {
        continue;
      }
      control.setAttribute("aria-pressed", String(verified));
      control.classList.toggle("is-verified", verified);
      const check = control.querySelector(".analysis-zone-row__check, .analysis-marker__check");
      if (check) {
        if (check.classList.contains("analysis-marker__check")) {
          check.hidden = !verified;
        } else {
          check.textContent = verified ? "✓" : "";
        }
      }
    }
  }

  for (const control of root.querySelectorAll("[data-zone-id]")) {
    const zoneId = control.dataset.zoneId;
    control.addEventListener("click", () => {
      const verified = control.getAttribute("aria-pressed") !== "true";
      const persisted = setEarZoneVerified(zoneId, verified);
      updateZoneControls(zoneId, verified);
      status.textContent = persisted
        ? `${zoneId} ${verified ? "marked verified" : "unverified"}.`
        : `${zoneId} ${verified ? "marked verified" : "unverified"} for this session only; the change could not be saved.`;
    });
    control.addEventListener("pointerenter", () => setZoneHighlight(zoneId, true));
    control.addEventListener("pointerleave", () => setZoneHighlight(zoneId, false));
    control.addEventListener("focus", () => setZoneHighlight(zoneId, true));
    control.addEventListener("blur", () => setZoneHighlight(zoneId, false));
  }

  const confirmButton = root.querySelector("#confirm-analysis");
  if (confirmButton) {
    confirmButton.addEventListener("click", onConfirm);
    root.querySelector("#retake-photo").addEventListener("click", onRetake);
  }
}
