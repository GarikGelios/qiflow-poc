import { getState, updateSymptoms } from "../store.js";
import { extractTerms } from "../data/tcm-dictionary.js";

const FREQUENCIES = ["First time", "Daily", "Weekly", "Monthly", "Annually"];
const DEBOUNCE_MS = 180;

function renderTermList(list, terms, dismissedTermIds) {
  list.replaceChildren();

  const visibleTerms = terms.filter((term) => !dismissedTermIds.has(term.id));
  if (visibleTerms.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "terms-empty";
    emptyMessage.textContent = "Matched terms will appear here as you type.";
    list.append(emptyMessage);
    return visibleTerms;
  }

  for (const term of visibleTerms) {
    const pill = document.createElement("span");
    pill.className = "pill term-pill";

    const label = document.createElement("span");
    label.textContent = term.label;

    const removeButton = document.createElement("button");
    removeButton.className = "term-pill__remove";
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", `Remove ${term.label}`);
    removeButton.textContent = "×";
    removeButton.addEventListener("click", () => {
      dismissedTermIds.add(term.id);
      const currentTerms = getState().symptoms.extractedTerms.filter(
        (currentTerm) => currentTerm.id !== term.id
      );
      updateSymptoms({ extractedTerms: currentTerms });
      renderTermList(list, currentTerms, dismissedTermIds);
    });

    pill.append(label, removeButton);
    list.append(pill);
  }

  return visibleTerms;
}

function renderStepper() {
  return `
    <div class="stepper" aria-label="Progress: step 1 of 4">
      <span class="stepper__label">Step 1 of 4</span>
      <div class="stepper__track" aria-hidden="true">
        <span class="stepper__dot" aria-current="step"></span>
        <span class="stepper__segment"></span>
        <span class="stepper__dot"></span>
        <span class="stepper__segment"></span>
        <span class="stepper__dot"></span>
        <span class="stepper__segment"></span>
        <span class="stepper__dot"></span>
      </div>
    </div>
  `;
}

export function renderIntake(root, { onContinue }) {
  const state = getState();
  const dismissedTermIds = new Set();
  root.innerHTML = `
    <header class="app-header">
      <a class="app-brand" href="#/intake" aria-label="QiFlow PoC home">
        <span>QiFlow PoC</span>
        <img class="app-brand__mark" src="./assets/icons/logo-mark.svg" alt="">
      </a>
    </header>

    <section class="screen-layout intake-screen" aria-labelledby="intake-title">
      ${renderStepper()}

      <div class="intake-heading">
        <h1 id="intake-title">Symptom Intake</h1>
        <h2>What symptoms are you experiencing?</h2>
        <p id="symptom-help">
          Describe what you are feeling in your own words. This prototype matches
          a few keywords to illustrative body-area terms.
        </p>
      </div>

      <div class="card intake-card">
        <label class="visually-hidden" for="symptom-input">Describe your symptoms</label>
        <textarea
          class="intake-textarea"
          id="symptom-input"
          name="symptoms"
          rows="5"
          placeholder="For example: a dull ache in my lower back, and dry eyes..."
          aria-describedby="symptom-help"
        ></textarea>
        <section class="terms-panel" aria-labelledby="terms-heading">
          <h3 class="terms-panel__label" id="terms-heading">Extracted TCM Terms</h3>
          <div class="term-list" id="term-list" aria-live="polite"></div>
        </section>
      </div>

      <fieldset class="frequency-section">
        <legend class="frequency-section__title">How often do you experience this?</legend>
        <div class="frequency-options" role="group" aria-label="Symptom frequency"></div>
      </fieldset>

      <div class="screen-actions">
        <button class="button button--primary" id="continue-button" type="button">
          Continue to Known Diagnoses <span aria-hidden="true">→</span>
        </button>
        <p class="prototype-note">Prototype • Non-Advisory Flow</p>
      </div>
    </section>
  `;

  const textarea = root.querySelector("#symptom-input");
  const termList = root.querySelector("#term-list");
  const continueButton = root.querySelector("#continue-button");
  const frequencyOptions = root.querySelector(".frequency-options");
  let extractionTimer;

  textarea.value = state.symptoms.rawText;
  for (const frequency of FREQUENCIES) {
    const button = document.createElement("button");
    button.className = "pill frequency-option";
    button.type = "button";
    button.textContent = frequency;
    button.setAttribute("aria-pressed", String(state.symptoms.frequency === frequency));
    button.addEventListener("click", () => {
      updateSymptoms({ frequency });
      for (const option of frequencyOptions.querySelectorAll("button")) {
        option.setAttribute("aria-pressed", String(option === button));
      }
    });
    frequencyOptions.append(button);
  }

  const updateTerms = () => {
    const extractedTerms = extractTerms(textarea.value);
    const visibleTerms = renderTermList(termList, extractedTerms, dismissedTermIds);
    updateSymptoms({ extractedTerms: visibleTerms });
    continueButton.disabled = !textarea.value.trim() && visibleTerms.length === 0;
  };

  updateTerms();
  textarea.addEventListener("input", () => {
    updateSymptoms({ rawText: textarea.value });
    continueButton.disabled = textarea.value.trim() === "" &&
      getState().symptoms.extractedTerms.length === 0;
    window.clearTimeout(extractionTimer);
    extractionTimer = window.setTimeout(updateTerms, DEBOUNCE_MS);
  });

  continueButton.addEventListener("click", () => {
    if (!continueButton.disabled) {
      onContinue();
    }
  });
}
