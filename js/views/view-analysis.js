import {
  addEarZoneToSelection,
  getState,
  isValidEarScanImageDataUrl,
  setEarZoneVerified
} from "../store.js";
import {
  EAR_ZONE_INDEX,
  getEarZone
} from "../data/ear-zones.js";

const ZONE_MAP_PATH = "./assets/svg/ear-auricular-reflexology-zones-svg.svg";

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

function createZoneCallout(zone, verified) {
  const button = document.createElement("button");
  button.className = `analysis-zone-callout${verified ? " is-verified" : ""}`;
  button.type = "button";
  button.dataset.zoneId = zone.id;
  button.setAttribute("aria-pressed", String(verified));
  button.setAttribute(
    "aria-label",
    `${zone.name}. ${zone.organs.length
      ? `Mapped to ${zone.organs.join(", ")}.`
      : "Visual region; no explicit organ mapping."} Toggle verification.`
  );

  const copy = document.createElement("span");
  copy.className = "analysis-zone-callout__copy";

  const title = document.createElement("span");
  title.className = "analysis-zone-callout__title";
  title.textContent = zone.name;

  const check = document.createElement("span");
  check.className = "analysis-zone-callout__check";
  check.setAttribute("aria-hidden", "true");
  check.textContent = verified ? "✓" : "";
  title.append(check);

  const detail = document.createElement("span");
  detail.className = "analysis-zone-callout__detail";
  detail.textContent = zone.organs.length
    ? `Organ mapping: ${zone.organs.join(", ")}`
    : "Visual only • No organ mapping";

  copy.append(title, detail);
  button.append(copy);
  return button;
}

function createOverlayCallout(zone, verified) {
  const callout = document.createElement("span");
  callout.className = `analysis-overlay-callout${verified ? " is-verified" : ""}`;
  callout.dataset.zoneId = zone.id;
  callout.setAttribute("aria-hidden", "true");

  const title = document.createElement("span");
  title.className = "analysis-overlay-callout__title";
  title.textContent = zone.name;

  const check = document.createElement("span");
  check.className = "analysis-overlay-callout__check";
  check.textContent = verified ? "✓" : "○";
  callout.append(title, check);
  return callout;
}

function configureZoneSvg(sourceSvg, selectedZoneIds, verifiedZoneIds) {
  const sourcePaths = [...sourceSvg.querySelectorAll(".ear-zone[data-zone-id][data-zone-name]")];
  const sourcePathById = new Map(
    sourcePaths.map((path) => [path.getAttribute("data-zone-id"), path])
  );
  const missingIds = [...EAR_ZONE_INDEX.keys()].filter((id) => !sourcePathById.has(id));
  const extraIds = [...sourcePathById.keys()].filter((id) => !EAR_ZONE_INDEX.has(id));
  const nameMismatches = [...EAR_ZONE_INDEX.values()].filter((zone) =>
    sourcePathById.get(zone.id)?.getAttribute("data-zone-name") !== zone.name
  );
  if (
    sourcePaths.length !== EAR_ZONE_INDEX.size ||
    missingIds.length > 0 ||
    extraIds.length > 0 ||
    nameMismatches.length > 0
  ) {
    throw new Error("Ear-zone index IDs and names must match the reflexology SVG.");
  }

  const svg = document.importNode(sourceSvg, true);
  svg.classList.add("analysis-zone-map");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.querySelectorAll("style").forEach((style) => style.remove());

  const selectedIds = new Set(selectedZoneIds);
  const verifiedIds = new Set(verifiedZoneIds);
  for (const path of svg.querySelectorAll(".ear-zone[data-zone-id]")) {
    const zoneId = path.getAttribute("data-zone-id");
    path.setAttribute("data-selected", String(selectedIds.has(zoneId)));
    path.setAttribute("data-verified", String(verifiedIds.has(zoneId)));
    path.setAttribute("tabindex", "-1");
    path.removeAttribute("role");
    path.removeAttribute("aria-label");
  }
  return svg;
}

function getZonePath(map, zoneId) {
  return [...map.querySelectorAll(".ear-zone[data-zone-id]")]
    .find((path) => path.getAttribute("data-zone-id") === zoneId) || null;
}

function getPathCenterInStage(path, stage) {
  const svg = path.ownerSVGElement;
  const matrix = path.getScreenCTM();
  if (!svg || !matrix) {
    return null;
  }

  const bounds = path.getBBox();
  const point = svg.createSVGPoint();
  point.x = bounds.x + bounds.width / 2;
  point.y = bounds.y + bounds.height / 2;
  const screenPoint = point.matrixTransform(matrix);
  const stageBounds = stage.getBoundingClientRect();
  return {
    x: screenPoint.x - stageBounds.left,
    y: screenPoint.y - stageBounds.top
  };
}

function positionOverlayCallouts(root) {
  const stage = root.querySelector("#analysis-photo-stage");
  const map = root.querySelector("#analysis-zone-map");
  const overlay = root.querySelector("#analysis-map-callouts");
  const stageBounds = stage.getBoundingClientRect();
  const placed = [];
  const padding = 8;

  for (const callout of overlay.querySelectorAll(".analysis-overlay-callout")) {
    const path = getZonePath(map, callout.dataset.zoneId);
    const anchor = path && getPathCenterInStage(path, stage);
    if (!anchor) {
      continue;
    }

    const width = callout.offsetWidth;
    const height = callout.offsetHeight;
    const minX = padding + width / 2;
    const maxX = stageBounds.width - padding - width / 2;
    const minY = padding + height / 2;
    const maxY = stageBounds.height - padding - height / 2;
    const candidates = [
      { x: anchor.x, y: anchor.y - height / 2 - 12 },
      { x: anchor.x, y: anchor.y + height / 2 + 12 },
      { x: anchor.x - width / 2 - 12, y: anchor.y },
      { x: anchor.x + width / 2 + 12, y: anchor.y },
      { x: anchor.x - width / 2 - 10, y: anchor.y - height / 2 - 10 },
      { x: anchor.x + width / 2 + 10, y: anchor.y + height / 2 + 10 },
      { x: anchor.x, y: anchor.y }
    ].map((candidate) => ({
      x: Math.max(minX, Math.min(maxX, candidate.x)),
      y: Math.max(minY, Math.min(maxY, candidate.y))
    }));

    let best = candidates[0];
    let bestOverlap = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      const rect = {
        left: candidate.x - width / 2,
        right: candidate.x + width / 2,
        top: candidate.y - height / 2,
        bottom: candidate.y + height / 2
      };
      const overlap = placed.reduce((total, previous) => {
        const xOverlap = Math.max(0, Math.min(rect.right, previous.right) - Math.max(rect.left, previous.left));
        const yOverlap = Math.max(0, Math.min(rect.bottom, previous.bottom) - Math.max(rect.top, previous.top));
        return total + xOverlap * yOverlap;
      }, 0);
      if (overlap < bestOverlap) {
        best = candidate;
        bestOverlap = overlap;
      }
      if (overlap === 0) {
        break;
      }
    }

    callout.style.left = `${best.x}px`;
    callout.style.top = `${best.y}px`;
    placed.push({
      left: best.x - width / 2,
      right: best.x + width / 2,
      top: best.y - height / 2,
      bottom: best.y + height / 2
    });
  }
}

function bindZoneCallout(root, zone, setMapHighlight) {
  const callout = [...root.querySelectorAll(".analysis-zone-callout")]
    .find((element) => element.dataset.zoneId === zone.id);
  if (!callout) {
    return;
  }
  const status = root.querySelector("#analysis-status");
  const map = root.querySelector("#analysis-zone-map");

  callout.addEventListener("click", () => {
    const verified = callout.getAttribute("aria-pressed") !== "true";
    const persisted = setEarZoneVerified(zone.id, verified);
    callout.setAttribute("aria-pressed", String(verified));
    callout.classList.toggle("is-verified", verified);
    callout.querySelector(".analysis-zone-callout__check").textContent = verified ? "✓" : "";

    const path = getZonePath(map, zone.id);
    if (path) {
      path.setAttribute("data-verified", String(verified));
    }
    const badge = [...root.querySelectorAll(".analysis-overlay-callout")]
      .find((element) => element.dataset.zoneId === zone.id);
    if (badge) {
      badge.classList.toggle("is-verified", verified);
      badge.querySelector(".analysis-overlay-callout__check").textContent = verified ? "✓" : "○";
    }
    status.textContent = persisted
      ? `${zone.name} ${verified ? "marked verified" : "unverified"}.`
      : "Verification is available for this session only; the change could not be saved.";
  });
  callout.addEventListener("pointerenter", () => setMapHighlight(zone.id, true));
  callout.addEventListener("pointerleave", () => setMapHighlight(zone.id, false));
  callout.addEventListener("focus", () => setMapHighlight(zone.id, true));
  callout.addEventListener("blur", () => setMapHighlight(zone.id, false));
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

  return `
    <figure class="analysis-photo-card">
      <div class="analysis-visual-grid">
        <div class="analysis-photo-stage" id="analysis-photo-stage">
          <img
            class="analysis-photo"
            id="analysis-photo"
            alt="Ear photo selected for this PoC scan"
          >
          <div
            class="analysis-zone-map-stage"
            id="analysis-zone-map"
            role="img"
            aria-label="Illustrative reflexology regions. Hover to reveal titles or tap a region to add it; the picker below also supports keyboard selection."
          >
            <p class="analysis-map-loading" id="analysis-map-loading">Loading zone map…</p>
          </div>
          <div class="analysis-map-callouts" id="analysis-map-callouts" aria-hidden="true"></div>
          <div class="analysis-zone-hover-callout" id="analysis-zone-hover-callout" aria-hidden="true"></div>
        </div>
      </div>
      <figcaption class="analysis-photo-disclaimer">
        Illustrative reflexology regions only. Map placement is not an anatomical match, CV finding, or medical advice.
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
            Highlighted Reflexology Regions (Tap to Verify)
          </h2>
          <div class="analysis-zone-list" id="analysis-zone-list" role="group" aria-label="Selected simulated regions">
          </div>
          <div class="analysis-add-zone">
            <label for="analysis-zone-select">Add a region manually</label>
            <div class="analysis-add-zone__controls">
              <select id="analysis-zone-select" aria-label="Choose a reflexology region to add"></select>
              <button id="add-analysis-zone" type="button">Add to highlights</button>
            </div>
          </div>
          <p class="analysis-map-error" id="analysis-map-error" role="alert" hidden></p>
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
  root.querySelector("#confirm-analysis")?.addEventListener("click", onConfirm);
  root.querySelector("#retake-photo")?.addEventListener("click", onRetake);
  root.querySelector("#open-analysis-camera")?.addEventListener("click", onOpenCamera);

  if (!hasPhoto) {
    return () => {};
  }

  let isActive = true;
  let resizeObserver = null;
  let resizeFrame = 0;
  const image = root.querySelector("#analysis-photo");
  image.src = state.earScan.imageDataUrl;
  image.addEventListener("error", () => {
    image.closest(".analysis-photo-stage").hidden = true;
    root.querySelector("#analysis-image-error").hidden = false;
    root.querySelector("#confirm-analysis").hidden = true;
    root.querySelector("#analysis-status").textContent =
      "The saved photo could not be displayed. Retake it or choose another image.";
  }, { once: true });

  const allZones = [...EAR_ZONE_INDEX.values()];
  const zoneById = new Map(allZones.map((zone) => [zone.id, zone]));
  const list = root.querySelector("#analysis-zone-list");
  const map = root.querySelector("#analysis-zone-map");
  const stage = root.querySelector("#analysis-photo-stage");
  const overlay = root.querySelector("#analysis-map-callouts");
  const hoverCallout = root.querySelector("#analysis-zone-hover-callout");
  const zoneSelect = root.querySelector("#analysis-zone-select");
  const addZoneButton = root.querySelector("#add-analysis-zone");
  const status = root.querySelector("#analysis-status");

  function setMapHighlight(zoneId, highlighted) {
    const path = getZonePath(map, zoneId);
    path?.classList.toggle("is-highlighted", highlighted);
  }

  function scheduleCalloutPositioning() {
    if (!isActive || resizeFrame) {
      return;
    }
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      if (isActive && map.querySelector("svg")) {
        positionOverlayCallouts(root);
      }
    });
  }

  function refreshZonePicker() {
    const selectedIds = new Set(getState().earScan.selectedZoneIds);
    const remainingZones = allZones.filter((zone) => !selectedIds.has(zone.id));
    zoneSelect.replaceChildren(...remainingZones.map((zone) => {
      const option = document.createElement("option");
      option.value = zone.id;
      option.textContent = zone.name;
      return option;
    }));
    if (remainingZones.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "All regions are highlighted";
      zoneSelect.append(option);
    }
    zoneSelect.disabled = remainingZones.length === 0;
    addZoneButton.disabled = remainingZones.length === 0;
  }

  function addZone(zoneId) {
    const zone = zoneById.get(zoneId);
    if (!zone) {
      throw new RangeError(`Unknown ear zone: ${zoneId}`);
    }
    const result = addEarZoneToSelection(zone.id);
    if (!result.added) {
      status.textContent = `${zone.name} is already in the highlights list.`;
      return;
    }

    const callout = createZoneCallout(zone, false);
    list.append(callout);
    bindZoneCallout(root, zone, setMapHighlight);
    overlay.append(createOverlayCallout(zone, false));
    const path = getZonePath(map, zone.id);
    path?.setAttribute("data-selected", "true");
    path?.setAttribute("data-verified", "false");
    refreshZonePicker();
    scheduleCalloutPositioning();
    status.textContent = result.persisted
      ? `${zone.name} added to highlights, unverified.`
      : `${zone.name} added for this session; the selection could not be saved.`;
  }

  function showHoverCallout(path) {
    const zone = getEarZone(path.getAttribute("data-zone-id"));
    const anchor = getPathCenterInStage(path, stage);
    if (!zone || !anchor) {
      return;
    }
    const selected = getState().earScan.selectedZoneIds.includes(zone.id);
    hoverCallout.textContent = selected ? zone.name : `${zone.name} · Tap to add`;
    hoverCallout.classList.add("is-visible");
    const stageBounds = stage.getBoundingClientRect();
    const width = hoverCallout.offsetWidth;
    const height = hoverCallout.offsetHeight;
    hoverCallout.style.left = `${Math.max(
      width / 2 + 8,
      Math.min(stageBounds.width - width / 2 - 8, anchor.x)
    )}px`;
    hoverCallout.style.top = `${Math.max(
      height / 2 + 8,
      Math.min(stageBounds.height - height / 2 - 8, anchor.y - height / 2 - 12)
    )}px`;
  }

  const initialState = getState();
  const selectedZones = initialState.earScan.selectedZoneIds.map((id) => zoneById.get(id));
  if (selectedZones.some((zone) => !zone)) {
    throw new Error("A selected ear zone is missing from the loaded index.");
  }
  list.replaceChildren(...selectedZones.map((zone) =>
    createZoneCallout(zone, initialState.earScan.verifiedZoneIds.includes(zone.id))
  ));
  for (const zone of selectedZones) {
    bindZoneCallout(root, zone, setMapHighlight);
    overlay.append(createOverlayCallout(
      zone,
      initialState.earScan.verifiedZoneIds.includes(zone.id)
    ));
  }
  refreshZonePicker();

  addZoneButton.addEventListener("click", () => addZone(zoneSelect.value));
  zoneSelect.addEventListener("change", () => {
    addZoneButton.disabled = !zoneSelect.value;
  });

  void (async () => {
    try {
      const response = await fetch(ZONE_MAP_PATH);
      if (!response.ok) {
        throw new Error(`Zone map request failed with HTTP ${response.status}.`);
      }
      const svgText = (await response.text())
        .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "");
      const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
      if (parsed.querySelector("parsererror") || parsed.documentElement.localName !== "svg") {
        throw new Error("The reflexology zone SVG could not be parsed.");
      }

      if (!isActive) {
        return;
      }
      const currentState = getState();
      const svg = configureZoneSvg(
        parsed.documentElement,
        currentState.earScan.selectedZoneIds,
        currentState.earScan.verifiedZoneIds
      );
      map.replaceChildren(svg);
      map.addEventListener("pointerover", (event) => {
        const path = event.target instanceof Element
          ? event.target.closest(".ear-zone[data-zone-id]")
          : null;
        if (!path) {
          return;
        }
        path.classList.add("is-highlighted");
        showHoverCallout(path);
      });
      map.addEventListener("pointerout", (event) => {
        const path = event.target instanceof Element
          ? event.target.closest(".ear-zone[data-zone-id]")
          : null;
        if (!path) {
          return;
        }
        path.classList.remove("is-highlighted");
        hoverCallout.classList.remove("is-visible");
      });
      map.addEventListener("click", (event) => {
        const path = event.target instanceof Element
          ? event.target.closest(".ear-zone[data-zone-id]")
          : null;
        if (!path) {
          return;
        }
        const zoneId = path.getAttribute("data-zone-id");
        if (!getState().earScan.selectedZoneIds.includes(zoneId)) {
          addZone(zoneId);
        }
      });
      scheduleCalloutPositioning();
      if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(scheduleCalloutPositioning);
        resizeObserver.observe(stage);
      } else {
        window.addEventListener("resize", scheduleCalloutPositioning);
      }
    } catch (error) {
      if (!isActive) {
        return;
      }
      root.querySelector("#analysis-map-loading").textContent = "";
      const mapError = root.querySelector("#analysis-map-error");
      mapError.hidden = false;
      mapError.textContent = "The zone illustration could not be loaded. Use the region picker and verification list below.";
      console.error("QiFlow reflexology zone map could not be displayed.", error);
    }
  })();

  return () => {
    isActive = false;
    if (resizeFrame) {
      window.cancelAnimationFrame(resizeFrame);
    }
    resizeObserver?.disconnect();
    window.removeEventListener("resize", scheduleCalloutPositioning);
  };
}
