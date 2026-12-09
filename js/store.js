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
    diagnoses: Array.isArray(value.diagnoses) ? value.diagnoses : [],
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
