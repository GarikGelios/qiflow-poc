import { diagnosisDictionary } from "../data/tcm-dictionary.js";
import { EAR_ZONE_ORGANS } from "../data/ear-zones.js";

const diagnosisLookup = new Map();

for (const diagnosis of diagnosisDictionary) {
  for (const alias of [diagnosis.label, ...diagnosis.aliases]) {
    diagnosisLookup.set(normalizeDiagnosisName(alias), diagnosis);
  }
}

export function normalizeDiagnosisName(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

export function resolveDiagnosis(value) {
  const enteredName = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!enteredName) {
    throw new TypeError("Diagnosis name must not be empty.");
  }

  const match = diagnosisLookup.get(normalizeDiagnosisName(enteredName));
  return {
    name: match ? match.label : enteredName,
    normalizedName: normalizeDiagnosisName(match ? match.label : enteredName),
    dictionaryId: match ? match.id : null,
    mappingStatus: match ? "mapped" : "unmapped",
    mappedOrgans: match ? [...match.organs] : []
  };
}

export function createDiagnosisRecord(value, id) {
  const diagnosis = resolveDiagnosis(value);
  return {
    id,
    ...diagnosis
  };
}

export function aggregateOrganSummary(state) {
  if (!state || typeof state !== "object") {
    throw new TypeError("Organ aggregation requires app state.");
  }

  const organTotals = new Map();
  const seenSymptoms = new Set();
  const seenDiagnoses = new Set();

  function addContribution(organ, source, frequency) {
    if (typeof organ !== "string" || !organ.trim()) {
      return;
    }

    const name = organ.trim();
    let total = organTotals.get(name);
    if (!total) {
      total = {
        name,
        count: 0,
        sources: { symptom: 0, diagnosis: 0, earScan: 0 },
        frequencies: {}
      };
      organTotals.set(name, total);
    }
    total.count += 1;
    total.sources[source] += 1;
    if (source === "symptom" && typeof frequency === "string" && frequency) {
      total.frequencies[frequency] = (total.frequencies[frequency] || 0) + 1;
    }
  }

  const symptoms = state.symptoms && Array.isArray(state.symptoms.extractedTerms)
    ? state.symptoms.extractedTerms
    : [];
  const symptomFrequency = state.symptoms && state.symptoms.frequency;

  for (const term of symptoms) {
    if (!term || typeof term !== "object") {
      continue;
    }
    const key = typeof term.id === "string" ? term.id : term.label;
    if (typeof key === "string" && seenSymptoms.has(key)) {
      continue;
    }
    if (typeof key === "string") {
      seenSymptoms.add(key);
    }
    if (Array.isArray(term.organs)) {
      for (const organ of new Set(term.organs)) {
        addContribution(organ, "symptom", symptomFrequency);
      }
    }
  }

  const diagnoses = Array.isArray(state.diagnoses) ? state.diagnoses : [];
  for (const diagnosis of diagnoses) {
    if (!diagnosis || typeof diagnosis !== "object" || !Array.isArray(diagnosis.mappedOrgans)) {
      continue;
    }
    const key = typeof diagnosis.dictionaryId === "string"
      ? diagnosis.dictionaryId
      : diagnosis.normalizedName;
    if (typeof key === "string" && seenDiagnoses.has(key)) {
      continue;
    }
    if (typeof key === "string") {
      seenDiagnoses.add(key);
    }
    for (const organ of new Set(diagnosis.mappedOrgans)) {
      addContribution(organ, "diagnosis", null);
    }
  }

  const selectedZoneIds = state.earScan && Array.isArray(state.earScan.selectedZoneIds)
    ? new Set(state.earScan.selectedZoneIds)
    : new Set();
  const verifiedZoneIds = state.earScan && Array.isArray(state.earScan.verifiedZoneIds)
    ? new Set(state.earScan.verifiedZoneIds)
    : new Set();
  for (const zoneId of selectedZoneIds) {
    if (!verifiedZoneIds.has(zoneId)) {
      continue;
    }
    const organs = EAR_ZONE_ORGANS[zoneId] || [];
    for (const organ of new Set(organs)) {
      addContribution(organ, "earScan", null);
    }
  }

  const organs = [...organTotals.values()];
  organs.sort((left, right) => right.count - left.count);
  return {
    totalOrganCount: organs.length,
    organs
  };
}
