export const symptomDictionary = [
  {
    id: "lower-back-pain",
    label: "Lower Back Pain",
    organs: ["Kidney", "Back"],
    keywords: ["lower back", "backache", "back pain", "ache"]
  },
  {
    id: "dry-eyes",
    label: "Dry Eyes",
    organs: ["Eyes", "Liver"],
    keywords: ["dry eyes", "dry eye"]
  },
  {
    id: "fatigue",
    label: "Fatigue",
    organs: ["Spleen", "Kidney"],
    keywords: ["tired", "fatigue", "low energy"]
  },
  {
    id: "headache",
    label: "Headache",
    organs: ["Head", "Liver"],
    keywords: ["headache", "head pain", "migraine"]
  }
];

export const diagnosisDictionary = [
  {
    id: "insomnia",
    label: "Insomnia",
    aliases: ["insomnia"],
    organs: ["Heart", "Kidney"]
  },
  {
    id: "mild-hypertension",
    label: "Mild Hypertension",
    aliases: ["mild hypertension"],
    organs: ["Liver", "Kidney"]
  },
  {
    id: "chronic-fatigue",
    label: "Chronic Fatigue",
    aliases: ["chronic fatigue"],
    organs: ["Spleen", "Kidney"]
  },
  {
    id: "gastritis",
    label: "Gastritis",
    aliases: ["gastritis"],
    organs: ["Stomach", "Spleen"]
  },
  {
    id: "chronic-migraine",
    label: "Chronic Migraine",
    aliases: ["chronic migraine"],
    organs: ["Liver", "Gallbladder"]
  }
];

export const diagnosisQuickAddSuggestions = [
  "Chronic Fatigue",
  "Gastritis"
];

export function extractTerms(text) {
  if (typeof text !== "string" || text.trim() === "") {
    return [];
  }

  const normalizedText = text.toLocaleLowerCase();
  return symptomDictionary
    .map((entry, order) => {
      const matches = entry.keywords
        .map((keyword) => ({
          keyword,
          index: normalizedText.indexOf(keyword)
        }))
        .filter((match) => match.index !== -1)
        .sort((left, right) => left.index - right.index);

      if (matches.length === 0) {
        return null;
      }

      return {
        id: entry.id,
        label: entry.label,
        organs: [...entry.organs],
        keyword: matches[0].keyword,
        matchIndex: matches[0].index,
        order
      };
    })
    .filter((term) => term !== null)
    .sort((left, right) => left.matchIndex - right.matchIndex || left.order - right.order)
    .map(({ matchIndex, order, ...term }) => term);
}
