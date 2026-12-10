import {
  addDiagnosis,
  getState,
  removeDiagnosis
} from "../store.js";
import {
  diagnosisQuickAddSuggestions
} from "../data/tcm-dictionary.js";
import { resolveDiagnosis } from "../services/tcm-engine.js";

function renderStepper() {
  return `
    <div class="stepper diagnoses-stepper" aria-label="Progress: step 2 of 4">
      <span class="stepper__label">Step 2 of 4</span>
      <div class="stepper__track" aria-hidden="true">
        <span class="stepper__dot stepper__dot--complete">✓</span>
        <span class="stepper__segment stepper__segment--complete"></span>
        <span class="stepper__dot" aria-current="step"></span>
        <span class="stepper__segment"></span>
        <span class="stepper__dot"></span>
        <span class="stepper__segment"></span>
        <span class="stepper__dot"></span>
      </div>
    </div>
  `;
}

function renderDiagnosisCards(list, diagnoses, onRemove) {
  list.replaceChildren();

  if (diagnoses.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "diagnoses-empty";
    emptyMessage.textContent = "No diagnoses added yet.";
    list.append(emptyMessage);
    return;
  }

  for (const diagnosis of diagnoses) {
    const card = document.createElement("article");
    card.className = "diagnosis-card";

    const pill = document.createElement("span");
    pill.className = "pill diagnosis-pill";

    const name = document.createElement("span");
    name.textContent = diagnosis.name;

    const removeButton = document.createElement("button");
    removeButton.className = "diagnosis-pill__remove";
    removeButton.type = "button";
    removeButton.setAttribute("aria-label", `Remove ${diagnosis.name}`);
    removeButton.textContent = "×";
    removeButton.addEventListener("click", () => onRemove(diagnosis));
    pill.append(name, removeButton);

    const mapping = document.createElement("p");
    mapping.className = "diagnosis-card__mapping";
    mapping.textContent = diagnosis.mappingStatus === "mapped"
      ? `Mapped: ${diagnosis.mappedOrgans.join(", ")}`
      : "Unmapped (Custom) • No curated organ mapping";

    card.append(pill, mapping);
    list.append(card);
  }
}

export function renderDiagnoses(root, { onBack, onContinue }) {
  root.innerHTML = `
    <header class="app-header diagnoses-header">
      <button class="back-button" id="back-button" type="button" aria-label="Back to Symptom Intake">
        <span aria-hidden="true">←</span>
      </button>
      <a class="app-brand" href="#/intake" aria-label="QiFlow PoC home">
        <span>QiFlow PoC</span>
      </a>
      <img class="app-brand__mark" src="./assets/icons/logo-mark.svg" alt="">
    </header>

    <section class="screen-layout diagnoses-screen" aria-labelledby="diagnoses-title">
      ${renderStepper()}

      <div class="intake-heading diagnoses-heading">
        <h1 id="diagnoses-title">Known Diagnoses</h1>
        <h2>Do you have any known diagnoses?</h2>
        <p>
          Adding existing health conditions helps our system identify connected
          organ patterns. You can skip this step if none apply.
        </p>
      </div>

      <section class="diagnosis-entry card" aria-label="Add a diagnosis">
        <form class="diagnosis-entry__form" id="diagnosis-form">
          <label class="visually-hidden" for="diagnosis-input">Enter a diagnosis</label>
          <input
            class="diagnosis-entry__input"
            id="diagnosis-input"
            name="diagnosis"
            type="text"
            placeholder="Chronic Migraine"
            autocomplete="off"
            required
          >
          <button class="diagnosis-add-button" id="add-diagnosis" type="submit">
            <span aria-hidden="true">+</span> Add
          </button>
        </form>
        <div class="diagnosis-suggestions" id="diagnosis-suggestions" aria-label="Quick-add suggestions"></div>
      </section>

      <section class="diagnoses-list-section" aria-labelledby="diagnoses-list-heading">
        <h2 class="diagnoses-list-heading" id="diagnoses-list-heading">Added Diagnoses (TCM Linked)</h2>
        <div class="diagnoses-list" id="diagnoses-list" aria-live="polite"></div>
        <p class="visually-hidden" id="diagnosis-status" role="status" aria-live="polite" aria-atomic="true"></p>
      </section>

      <div class="screen-actions diagnoses-actions">
        <button class="button button--primary diagnoses-continue" id="continue-diagnoses" type="button">
          Continue to Scan Options <span aria-hidden="true">→</span>
        </button>
        <a class="diagnoses-skip" href="#/hub">Skip this step</a>
        <p class="prototype-note">Prototype • Non-Advisory Flow</p>
      </div>
    </section>
  `;

  const form = root.querySelector("#diagnosis-form");
  const input = root.querySelector("#diagnosis-input");
  const suggestionContainer = root.querySelector("#diagnosis-suggestions");
  const diagnosisList = root.querySelector("#diagnoses-list");
  const status = root.querySelector("#diagnosis-status");
  const initialState = getState();
  let diagnoses = initialState.diagnoses;

  function refresh() {
    diagnoses = getState().diagnoses;
    renderDiagnosisCards(diagnosisList, diagnoses, (diagnosis) => {
      removeDiagnosis(diagnosis.id);
      status.textContent = `${diagnosis.name} removed.`;
      refresh();
    });

    const selectedKeys = new Set(diagnoses.map((diagnosis) =>
      diagnosis.dictionaryId || diagnosis.normalizedName
    ));
    for (const button of suggestionContainer.querySelectorAll("button")) {
      const key = button.dataset.diagnosisKey;
      const selected = selectedKeys.has(key);
      button.disabled = selected;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("is-added", selected);
    }
  }

  for (const suggestion of diagnosisQuickAddSuggestions) {
    const resolved = resolveDiagnosis(suggestion);
    const button = document.createElement("button");
    button.className = "quick-add-button";
    button.type = "button";
    button.dataset.diagnosisKey = resolved.dictionaryId || resolved.normalizedName;
    button.setAttribute("aria-pressed", "false");
    button.textContent = suggestion;
    button.addEventListener("click", () => {
      const result = addDiagnosis(suggestion);
      if (result.added) {
        status.textContent = `${result.diagnosis.name} added.`;
      } else {
        status.textContent = `${result.diagnosis.name} is already added.`;
      }
      refresh();
    });
    suggestionContainer.append(button);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const enteredName = input.value.trim();
    if (!enteredName) {
      status.textContent = "Enter a diagnosis name.";
      input.focus();
      return;
    }

    const result = addDiagnosis(enteredName);
    if (!result.added) {
      status.textContent = `${result.diagnosis.name} is already added.`;
      input.focus();
      return;
    }

    status.textContent = result.diagnosis.mappingStatus === "mapped"
      ? `${result.diagnosis.name} added with curated organ mapping: ${result.diagnosis.mappedOrgans.join(", ")}.`
      : `${result.diagnosis.name} added as an unmapped custom diagnosis.`;
    input.value = "";
    refresh();
    input.focus();
  });

  root.querySelector("#back-button").addEventListener("click", onBack);
  root.querySelector("#continue-diagnoses").addEventListener("click", onContinue);
  refresh();
}
