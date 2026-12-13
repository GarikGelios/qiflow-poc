import { getState } from "../store.js";
import { aggregateOrganSummary } from "../services/tcm-engine.js";

function renderStepper() {
  return `
    <div class="stepper hub-stepper" aria-label="Progress: step 3 of 4">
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

function getOrganSummaryLabel(summary) {
  if (summary.totalOrganCount === 0) {
    return "0 Organs (No mapped inputs yet)";
  }

  const organNames = summary.organs.map((organ) => organ.name).join(", ");
  const countLabel = summary.totalOrganCount === 1 ? "1 Organ" : `${summary.totalOrganCount} Organs`;
  return `${countLabel} (${organNames})`;
}

function renderLockedCard(title, imagePath) {
  return `
    <article class="hub-card hub-card--locked" aria-label="${title}, coming soon, future version">
      <div class="hub-card__heading">
        <h3>${title}</h3>
        <p class="hub-card__locked-label">
          <svg viewBox="0 0 16 18" aria-hidden="true" focusable="false">
            <path d="M4 7V5a4 4 0 0 1 8 0v2M3 7h10v9H3z" fill="currentColor" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5"></path>
            <circle cx="8" cy="11" r="1" fill="#E5E4DF"></circle>
          </svg>
          Coming Soon
        </p>
      </div>
      <div class="hub-card__silhouette" aria-hidden="true">
        <img src="${imagePath}" alt="">
      </div>
      <p class="hub-card__future">Future Version</p>
    </article>
  `;
}

function renderModalityGrid() {
  return `
    <section class="hub-grid" aria-label="Body part scan options">
      <article class="hub-card hub-card--ear">
        <div class="hub-card__top">
          <div class="hub-card__heading">
            <h3>Ear</h3>
            <p class="hub-card__subtitle">The Active Option</p>
          </div>
          <img
            class="hub-ear-illustration"
            src="./assets/svg/ear-medium-light-skin-tone-svgrepo-com.svg"
            alt=""
          >
        </div>
        <span class="hub-card__ready">Ready for Scan</span>
        <button class="button button--primary hub-card__start" id="start-ear-scan" type="button">
          Start camera <span aria-hidden="true">→</span>
        </button>
      </article>
      ${renderLockedCard("Teeth", "./assets/svg/human-teeth-svgrepo-com.svg")}
      ${renderLockedCard("Palm", "./assets/svg/hand-svgrepo-com.svg")}
      ${renderLockedCard("Foot", "./assets/svg/human-foot-svgrepo-com.svg")}
    </section>
  `;
}

export function renderHub(root, { onBack, onStartEarScan, onViewMap }) {
  const summary = aggregateOrganSummary(getState());
  root.innerHTML = `
    <header class="app-header diagnoses-header hub-header">
      <button class="back-button" id="hub-back" type="button" aria-label="Back to Known Diagnoses">
        <span aria-hidden="true">←</span>
      </button>
      <a class="app-brand" href="#/intake" aria-label="QiFlow PoC home">
        <span>QiFlow PoC</span>
      </a>
      <img class="app-brand__mark" src="./assets/icons/logo-mark.svg" alt="">
    </header>

    <section class="screen-layout hub-screen" aria-labelledby="hub-title">
      ${renderStepper()}

      <div class="intake-heading hub-heading">
        <h1 id="hub-title">Body-Part Scan Hub</h1>
        <h2>Select a body part to scan</h2>
        <p>
          Provide photographs of your body parts to create a meridian channel
          mapping. The ear scan is available for this PoC.
        </p>
      </div>

      <section class="hub-summary card" aria-labelledby="hub-summary-label">
        <h2 class="hub-summary__label" id="hub-summary-label">Mapped from your inputs:</h2>
        <p class="hub-summary__pill" id="hub-organ-summary"></p>
      </section>

      ${renderModalityGrid()}

      <div class="screen-actions hub-actions">
        <button class="button button--primary hub-map-button" id="view-meridian-map" type="button">
          View Meridian Map <span aria-hidden="true">→</span>
        </button>
        <button class="hub-review" id="review-previous-steps" type="button">Review previous steps</button>
        <p class="prototype-note">Prototype • Non-Advisory Flow</p>
      </div>
    </section>
  `;

  root.querySelector("#hub-organ-summary").textContent = getOrganSummaryLabel(summary);
  root.querySelector("#hub-back").addEventListener("click", onBack);
  root.querySelector("#review-previous-steps").addEventListener("click", onBack);
  root.querySelector("#start-ear-scan").addEventListener("click", onStartEarScan);
  root.querySelector("#view-meridian-map").addEventListener("click", onViewMap);
}
