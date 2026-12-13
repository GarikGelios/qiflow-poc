import { getState, setActiveScreen } from "./store.js";
import { renderCamera } from "./views/view-camera.js";
import { renderDiagnoses } from "./views/view-diagnoses.js";
import { renderHub } from "./views/view-hub.js";
import { renderIntake } from "./views/view-intake.js";
import { renderAnalysis } from "./views/view-analysis.js";
import { initializeEarZoneIndex } from "./data/ear-zones.js";

const SCREEN_TITLES = {
  diagnoses: "Known Diagnoses",
  hub: "Scan Options",
  camera: "Ear Scan",
  analysis: "Ear Analysis",
  map: "Meridian Map"
};
const VALID_SCREENS = new Set(["intake", ...Object.keys(SCREEN_TITLES)]);
const appRoot = document.querySelector("#app");
let activeViewCleanup = null;

if (!appRoot) {
  throw new Error("QiFlow app root #app was not found.");
}

function screenFromHash() {
  const screen = window.location.hash.replace(/^#\/?/, "");
  return VALID_SCREENS.has(screen) ? screen : "intake";
}

function navigateTo(screen) {
  if (!VALID_SCREENS.has(screen)) {
    throw new RangeError(`Cannot navigate to unknown screen: ${screen}`);
  }
  setActiveScreen(screen);
  if (screenFromHash() !== screen) {
    window.location.hash = `/${screen}`;
  } else {
    renderScreen(screen);
  }
}

function renderPlaceholder(screen) {
  appRoot.innerHTML = `
    <header class="app-header">
      <a class="app-brand" href="#/intake" aria-label="QiFlow PoC home">
        <span>QiFlow PoC</span>
        <img class="app-brand__mark" src="./assets/icons/logo-mark.svg" alt="">
      </a>
    </header>
    <section class="screen-placeholder card" aria-labelledby="placeholder-title">
      <p class="stepper__label">Step ${getState().currentStep} of 4</p>
      <h1 id="placeholder-title">${SCREEN_TITLES[screen]}</h1>
      <p>This screen is planned for a later development phase.</p>
      <button class="button button--primary" id="back-to-intake" type="button">
        Back to Symptom Intake
      </button>
      <p class="prototype-note">Prototype • Non-Advisory Flow</p>
    </section>
  `;
  appRoot.querySelector("#back-to-intake").addEventListener("click", () => {
    navigateTo("intake");
  });
}

function renderScreen(screen) {
  if (activeViewCleanup) {
    activeViewCleanup();
    activeViewCleanup = null;
  }
  setActiveScreen(screen);
  if (screen === "intake") {
    renderIntake(appRoot, {
      onContinue: () => navigateTo("diagnoses")
    });
    return;
  }
  if (screen === "diagnoses") {
    renderDiagnoses(appRoot, {
      onBack: () => navigateTo("intake"),
      onContinue: () => navigateTo("hub")
    });
    return;
  }
  if (screen === "hub") {
    renderHub(appRoot, {
      onBack: () => navigateTo("diagnoses"),
      onStartEarScan: () => navigateTo("camera"),
      onViewMap: () => navigateTo("map")
    });
    return;
  }
  if (screen === "camera") {
    activeViewCleanup = renderCamera(appRoot, {
      onCancel: () => navigateTo("hub"),
      onCaptured: () => navigateTo("analysis")
    });
    return;
  }
  if (screen === "analysis") {
    activeViewCleanup = renderAnalysis(appRoot, {
      onBack: () => navigateTo("camera"),
      onRetake: () => navigateTo("camera"),
      onConfirm: () => navigateTo("map"),
      onOpenCamera: () => navigateTo("camera")
    });
    return;
  }
  renderPlaceholder(screen);
}

function handleRouteChange() {
  renderScreen(screenFromHash());
}

void initializeEarZoneIndex()
  .then(() => {
    window.addEventListener("hashchange", handleRouteChange);
    renderScreen(screenFromHash());
  })
  .catch((error) => {
    console.error("QiFlow ear-zone index could not be loaded.", error);
    appRoot.innerHTML = `
      <section class="screen-placeholder card" role="alert">
        <h1>QiFlow could not start</h1>
        <p>The ear-zone index could not be loaded. Check the connection and reload the app.</p>
      </section>
    `;
  });

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("QiFlow service worker registration failed.", error);
    });
  });
}
