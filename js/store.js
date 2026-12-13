import {
  createDiagnosisRecord,
  normalizeDiagnosisName
} from "./services/tcm-engine.js";
import {
  EAR_ZONE_IDS,
  selectRandomEarZoneIds
} from "./data/ear-zones.js";

const STORAGE_KEY = "qiflow.app-state.v1";
const VALID_SCREENS = new Set([
  "intake",
  "diagnoses",
  "hub",
  "camera",
  "analysis",
  "map"
]);
const VALID_FREQUENCIES = new Set([
  "First time",
  "Daily",
  "Weekly",
  "Monthly",
  "Annually"
]);
const STEP_BY_SCREEN = {
  intake: 1,
  diagnoses: 2,
  hub: 3,
  camera: 3,
  analysis: 3,
  map: 4
};
const VALID_FACING_MODES = new Set(["environment", "user"]);
const VALID_CAPTURE_SOURCES = new Set(["camera", "gallery", "sample"]);

export const initialState = {
  currentStep: 1,
  activeScreen: "intake",
  symptoms: {
    rawText: "",
    extractedTerms: [],
    frequency: "Daily"
  },
  diagnoses: [],
  earScan: {
    imageDataUrl: null,
    sourceType: null,
    capturedAt: null,
    facingMode: "environment",
    selectedZoneIds: [],
    verifiedZoneIds: []
  },
  mapSettings: {
    zoomLevel: 1,
    minOrgansThreshold: 1,
    minFrequencyThreshold: 1,
    visibleChannels: ["KI", "LV"]
  }
};

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isValidEarScanImageDataUrl(value) {
  return typeof value === "string" &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function createDiagnosisId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `diagnosis-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeDiagnoses(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const diagnoses = [];
  const seen = new Set();
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== "string" || !item.name.trim()) {
      continue;
    }
    const record = createDiagnosisRecord(
      item.name,
      typeof item.id === "string" && item.id ? item.id : createDiagnosisId()
    );
    const key = record.dictionaryId || normalizeDiagnosisName(record.name);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    diagnoses.push(record);
  }
  return diagnoses;
}

function normalizeEarScan(value) {
  const earScan = isRecord(value) ? value : {};
  const imageDataUrl = isValidEarScanImageDataUrl(earScan.imageDataUrl)
    ? earScan.imageDataUrl
    : null;
  const storedSelection = Array.isArray(earScan.selectedZoneIds)
    ? [...new Set(earScan.selectedZoneIds.filter((id) =>
      typeof id === "string" && EAR_ZONE_IDS.includes(id)
    ))]
    : [];
  const hasValidSelection = storedSelection.length >= 5 &&
    storedSelection.length <= EAR_ZONE_IDS.length;
  const selectedZoneIds = imageDataUrl
    ? hasValidSelection
      ? storedSelection
      : selectRandomEarZoneIds()
    : [];
  const verifiedZoneIds = imageDataUrl
    ? !hasValidSelection
      ? [...selectedZoneIds]
      : Array.isArray(earScan.verifiedZoneIds)
        ? [...new Set(earScan.verifiedZoneIds.filter((id) =>
          typeof id === "string" && selectedZoneIds.includes(id)
        ))]
        : [...selectedZoneIds]
    : [];
  return {
    imageDataUrl,
    sourceType: VALID_CAPTURE_SOURCES.has(earScan.sourceType) ? earScan.sourceType : null,
    capturedAt: typeof earScan.capturedAt === "string" &&
      !Number.isNaN(Date.parse(earScan.capturedAt))
      ? earScan.capturedAt
      : null,
    facingMode: VALID_FACING_MODES.has(earScan.facingMode)
      ? earScan.facingMode
      : initialState.earScan.facingMode,
    selectedZoneIds,
    verifiedZoneIds
  };
}

function normalizeState(value) {
  if (!isRecord(value)) {
    return structuredClone(initialState);
  }

  const activeScreen = VALID_SCREENS.has(value.activeScreen)
    ? value.activeScreen
    : initialState.activeScreen;
  const symptoms = isRecord(value.symptoms) ? value.symptoms : {};
  const mapSettings = isRecord(value.mapSettings) ? value.mapSettings : {};

  return {
    currentStep: STEP_BY_SCREEN[activeScreen],
    activeScreen,
    symptoms: {
      rawText: typeof symptoms.rawText === "string" ? symptoms.rawText : "",
      extractedTerms: Array.isArray(symptoms.extractedTerms)
        ? symptoms.extractedTerms
        : [],
      frequency: VALID_FREQUENCIES.has(symptoms.frequency)
        ? symptoms.frequency
        : initialState.symptoms.frequency
    },
    diagnoses: normalizeDiagnoses(value.diagnoses),
    earScan: normalizeEarScan(value.earScan),
    mapSettings: {
      ...initialState.mapSettings,
      ...mapSettings
    }
  };
}

function loadState() {
  try {
    const savedState = localStorage.getItem(STORAGE_KEY);
    if (savedState === null) {
      return structuredClone(initialState);
    }
    const parsedState = JSON.parse(savedState);
    const normalizedState = normalizeState(parsedState);
    const savedEarScan = isRecord(parsedState) && isRecord(parsedState.earScan)
      ? parsedState.earScan
      : {};
    const savedSelectionMatches = Array.isArray(savedEarScan.selectedZoneIds) &&
      JSON.stringify(savedEarScan.selectedZoneIds) ===
        JSON.stringify(normalizedState.earScan.selectedZoneIds);
    if (normalizedState.earScan.imageDataUrl && !savedSelectionMatches) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedState));
      } catch (error) {
        console.warn("QiFlow scan selections were migrated in memory but could not be saved.", error);
      }
    }
    return normalizedState;
  } catch (error) {
    console.warn("QiFlow state could not be loaded; starting with a fresh in-memory state.", error);
    return structuredClone(initialState);
  }
}

let state = loadState();
let warnedAboutPersistence = false;
const listeners = new Set();

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    if (!warnedAboutPersistence) {
      console.warn("QiFlow state is available in memory but could not be saved to localStorage.", error);
      warnedAboutPersistence = true;
    }
    return false;
  }
}

function commit(nextState) {
  state = normalizeState(nextState);
  const persisted = persistState();
  for (const listener of listeners) {
    listener(getState());
  }
  return persisted;
}

export function getState() {
  return structuredClone(state);
}

export function subscribe(listener) {
  if (typeof listener !== "function") {
    throw new TypeError("Store subscribers must be functions.");
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function updateSymptoms(patch) {
  if (!isRecord(patch)) {
    throw new TypeError("Symptom updates must be an object.");
  }
  commit({
    ...state,
    symptoms: {
      ...state.symptoms,
      ...patch
    }
  });
}

export function addDiagnosis(name) {
  const record = createDiagnosisRecord(name, createDiagnosisId());
  const key = record.dictionaryId || normalizeDiagnosisName(record.name);
  const existing = state.diagnoses.find((diagnosis) =>
    (diagnosis.dictionaryId || normalizeDiagnosisName(diagnosis.name)) === key
  );
  if (existing) {
    return { added: false, diagnosis: structuredClone(existing) };
  }

  commit({
    ...state,
    diagnoses: [...state.diagnoses, record]
  });
  return { added: true, diagnosis: structuredClone(record) };
}

export function removeDiagnosis(id) {
  if (typeof id !== "string" || !id) {
    throw new TypeError("A diagnosis ID is required.");
  }
  const diagnoses = state.diagnoses.filter((diagnosis) => diagnosis.id !== id);
  if (diagnoses.length === state.diagnoses.length) {
    return false;
  }
  commit({
    ...state,
    diagnoses
  });
  return true;
}

export function setDiagnoses(diagnoses) {
  if (!Array.isArray(diagnoses)) {
    throw new TypeError("Diagnoses must be provided as an array.");
  }
  const normalizedDiagnoses = normalizeDiagnoses(diagnoses);
  if (normalizedDiagnoses.length !== diagnoses.length) {
    throw new TypeError("Every diagnosis must have a non-empty name and be unique.");
  }
  commit({
    ...state,
    diagnoses: normalizedDiagnoses
  });
}

export function saveEarScan(capture) {
  if (!isRecord(capture)) {
    throw new TypeError("Ear scan capture data must be an object.");
  }
  if (!isValidEarScanImageDataUrl(capture.imageDataUrl)) {
    throw new TypeError("Ear scan image must be a JPEG data URL.");
  }
  if (!VALID_CAPTURE_SOURCES.has(capture.sourceType)) {
    throw new RangeError("Ear scan source must be camera, gallery, or sample.");
  }
  if (!VALID_FACING_MODES.has(capture.facingMode)) {
    throw new RangeError("Ear scan facing mode must be environment or user.");
  }
  if (typeof capture.capturedAt !== "string" ||
      Number.isNaN(Date.parse(capture.capturedAt))) {
    throw new TypeError("Ear scan capture time must be a valid date string.");
  }

  const selectedZoneIds = selectRandomEarZoneIds();
  const persisted = commit({
    ...state,
    earScan: {
      ...state.earScan,
      imageDataUrl: capture.imageDataUrl,
      sourceType: capture.sourceType,
      capturedAt: new Date(capture.capturedAt).toISOString(),
      facingMode: capture.facingMode,
      selectedZoneIds,
      verifiedZoneIds: [...selectedZoneIds]
    }
  });
  return { persisted };
}

export function addEarZoneToSelection(zoneId) {
  if (!EAR_ZONE_IDS.includes(zoneId)) {
    throw new RangeError(`Unknown ear zone: ${zoneId}`);
  }
  if (!state.earScan.imageDataUrl) {
    throw new Error("Ear zones cannot be selected without a saved photo.");
  }
  if (state.earScan.selectedZoneIds.includes(zoneId)) {
    return { added: false, persisted: true };
  }

  const persisted = commit({
    ...state,
    earScan: {
      ...state.earScan,
      selectedZoneIds: [...state.earScan.selectedZoneIds, zoneId]
    }
  });
  return { added: true, persisted };
}

export function setEarZoneVerified(zoneId, isVerified) {
  if (!EAR_ZONE_IDS.includes(zoneId)) {
    throw new RangeError(`Unknown ear zone: ${zoneId}`);
  }
  if (typeof isVerified !== "boolean") {
    throw new TypeError("Ear zone verification state must be a boolean.");
  }
  if (!state.earScan.imageDataUrl) {
    throw new Error("Ear zones cannot be verified without a saved photo.");
  }
  if (!state.earScan.selectedZoneIds.includes(zoneId)) {
    throw new RangeError(`Ear zone is not selected for this scan: ${zoneId}`);
  }

  const verifiedZoneIds = new Set(state.earScan.verifiedZoneIds);
  if (isVerified) {
    verifiedZoneIds.add(zoneId);
  } else {
    verifiedZoneIds.delete(zoneId);
  }
  return commit({
    ...state,
    earScan: {
      ...state.earScan,
      verifiedZoneIds: EAR_ZONE_IDS.filter((id) => verifiedZoneIds.has(id))
    }
  });
}

export function setEarScanFacingMode(facingMode) {
  if (!VALID_FACING_MODES.has(facingMode)) {
    throw new RangeError("Ear scan facing mode must be environment or user.");
  }
  return commit({
    ...state,
    earScan: {
      ...state.earScan,
      facingMode
    }
  });
}

export function clearEarScan() {
  return commit({
    ...state,
    earScan: structuredClone(initialState.earScan)
  });
}

export function setActiveScreen(screen) {
  if (!VALID_SCREENS.has(screen)) {
    throw new RangeError(`Unknown QiFlow screen: ${screen}`);
  }
  commit({
    ...state,
    activeScreen: screen,
    currentStep: STEP_BY_SCREEN[screen]
  });
}

export function resetState() {
  state = structuredClone(initialState);
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("QiFlow state was reset in memory but could not be cleared from localStorage.", error);
  }
  for (const listener of listeners) {
    listener(getState());
  }
}
