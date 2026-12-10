import {
  createDiagnosisRecord,
  normalizeDiagnosisName
} from "./services/tcm-engine.js";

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
  analysis: 4,
  map: 4
};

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
    facingMode: "environment",
    detectedZones: []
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

function normalizeState(value) {
  if (!isRecord(value)) {
    return structuredClone(initialState);
  }

  const activeScreen = VALID_SCREENS.has(value.activeScreen)
    ? value.activeScreen
    : initialState.activeScreen;
  const symptoms = isRecord(value.symptoms) ? value.symptoms : {};
  const earScan = isRecord(value.earScan) ? value.earScan : {};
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
    earScan: {
      ...initialState.earScan,
      ...earScan
    },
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
    return normalizeState(JSON.parse(savedState));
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
  } catch (error) {
    if (!warnedAboutPersistence) {
      console.warn("QiFlow state is available in memory but could not be saved to localStorage.", error);
      warnedAboutPersistence = true;
    }
  }
}

function commit(nextState) {
  state = normalizeState(nextState);
  persistState();
  for (const listener of listeners) {
    listener(getState());
  }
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
