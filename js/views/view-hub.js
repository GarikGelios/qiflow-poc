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

function renderEarIllustration() {
  return `
    <svg class="hub-ear-illustration" viewBox="0 0 120 160" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hub-ear-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#F4C5A5"></stop>
          <stop offset="1" stop-color="#E08E55"></stop>
        </linearGradient>
      </defs>
      <path d="M66 14C37 10 18 31 18 61c0 17 7 28 14 39 7 10 8 20 9 31 1 15 10 24 23 23 12-1 19-9 18-21-1-8-6-13-12-19-7-7-10-15-6-25 5-12 17-22 17-39 0-19-4-32-15-36Z" fill="url(#hub-ear-fill)" stroke="#9D5738" stroke-width="4" stroke-linejoin="round"></path>
      <path d="M61 35c-15 5-21 20-15 32 4 8 12 12 13 21 1 8-4 14-2 22 2 9 9 13 16 10 7-3 8-11 4-17-3-4-8-7-9-13-2-9 7-18 10-28 3-11-5-26-17-27Z" fill="none" stroke="#B96843" stroke-width="4" stroke-linecap="round"></path>
      <circle cx="59" cy="50" r="3" fill="#1B4D3E"></circle>
      <circle cx="50" cy="75" r="3" fill="#1B4D3E"></circle>
      <circle cx="69" cy="96" r="3" fill="#1B4D3E"></circle>
    </svg>
  `;
}

function renderLockedCard(title, silhouette) {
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
      <div class="hub-card__silhouette" aria-hidden="true">${silhouette}</div>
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
          ${renderEarIllustration()}
        </div>
        <span class="hub-card__ready">Ready for Scan</span>
        <button class="button button--primary hub-card__start" id="start-ear-scan" type="button">
          Start camera <span aria-hidden="true">→</span>
        </button>
      </article>
      ${renderLockedCard("Teeth", `
        <svg viewBox="0 0 120 100" focusable="false">
          <g fill="#B5B8B3" stroke="#8D938E" stroke-width="2">
            <path d="M26 14 37 9l8 5-2 12-8 2-8-5zM48 9h12l6 8-5 10H49l-5-9zM71 10l10-3 9 7-2 12-11 2-7-8zM93 19l9 1 5 9-5 9-10-1-4-9z"></path>
            <path d="M22 38 32 35l8 6-1 11-9 4-8-6zM45 34h13l5 8-4 11-12 1-6-9zM68 35h12l6 9-5 10H69l-5-10zM91 39l10 2 3 10-7 8-10-4-1-10z"></path>
          </g>
          <path d="M34 59c3 17 13 27 26 27s23-10 26-27" fill="none" stroke="#8D938E" stroke-width="5" stroke-linecap="round"></path>
        </svg>
      `)}
      ${renderLockedCard("Palm", `
        <svg viewBox="0 0 120 100" focusable="false">
          <path d="M43 87 30 55c-2-5 5-9 9-4l8 10-5-36c-1-7 9-8 10-1l4 28 1-38c0-7 10-7 10 0l1 37 4-29c1-7 10-5 9 2l-2 32 6-17c3-7 12-3 9 4L80 82c-4 8-11 12-21 12h-2c-7 0-11-2-14-7Z" fill="#B5B8B3" fill-opacity=".72" stroke="#8D938E" stroke-width="3" stroke-linejoin="round"></path>
        </svg>
      `)}
      ${renderLockedCard("Foot", `
        <svg viewBox="0 0 120 100" focusable="false">
          <path d="M49 85c-6-8-8-20-6-31l6-28c1-6 10-5 10 1l-1 18 6-30c1-6 10-5 10 1l-2 32 7-24c2-6 10-3 8 3l-5 25 8-14c3-5 10-1 7 4L81 79c-5 9-11 14-22 14-4 0-7-3-10-8Z" fill="#B5B8B3" fill-opacity=".72" stroke="#8D938E" stroke-width="3" stroke-linejoin="round"></path>
          <circle cx="70" cy="12" r="5" fill="#B5B8B3" stroke="#8D938E" stroke-width="2"></circle>
        </svg>
      `)}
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
