export const EAR_ZONE_IDS = [
  "ear-apex",
  "node",
  "h1",
  "h2",
  "h3",
  "h4",
  "anus",
  "external-genitalia",
  "prostate",
  "urethra",
  "fingers",
  "wrist",
  "elbow",
  "shoulder",
  "clavicle",
  "toe",
  "heel",
  "ankle",
  "knee",
  "hip",
  "internal-genitalia",
  "uterus-ovary",
  "shen-men",
  "pelvic-cavity",
  "sciatic-nerve",
  "buttocks",
  "lumbar-vertebrae",
  "abdomen",
  "thoracic-vertebrae",
  "chest",
  "cervical-vertebrae",
  "bladder",
  "kidney",
  "pancreas-gall-bladder",
  "liver",
  "large-intestine",
  "small-intestine",
  "duodenum",
  "rectum",
  "diaphragm",
  "stomach",
  "spleen",
  "cardia",
  "esophagus",
  "mouth",
  "lungs",
  "heart",
  "trachea",
  "external-nose",
  "adrenal-gland",
  "brain",
  "sanjiao",
  "endocrine",
  "occiput",
  "temple",
  "forehead",
  "throat",
  "tongue",
  "teeth",
  "internal-ear",
  "cheek",
  "eye",
  "lobe-zone-4",
  "lobe-zone-9",
  "tonsil",
  "lobe-zone-7"
];

export let EAR_ZONE_ORGANS = Object.create(null);
export let EAR_ZONE_INDEX = new Map();
let zoneIndexPromise;

export function initializeEarZoneIndex() {
  if (!zoneIndexPromise) {
    zoneIndexPromise = (async () => {
      const response = await fetch(new URL("./ear-zones-index.json", import.meta.url));
      if (!response.ok) {
        throw new Error(`Ear zone index request failed with HTTP ${response.status}.`);
      }

      const entries = await response.json();
      if (!Array.isArray(entries) || entries.length !== EAR_ZONE_IDS.length) {
        throw new TypeError("Ear zone index must contain exactly 66 regions.");
      }

      const index = new Map();
      for (const entry of entries) {
        if (
          !entry ||
          typeof entry.id !== "string" ||
          !EAR_ZONE_IDS.includes(entry.id) ||
          typeof entry.name !== "string" ||
          !entry.name.trim() ||
          !Array.isArray(entry.organs) ||
          entry.organs.some((organ) => typeof organ !== "string" || !organ.trim()) ||
          index.has(entry.id)
        ) {
          throw new TypeError("Ear zone index contains an invalid or duplicate region.");
        }
        index.set(entry.id, {
          id: entry.id,
          name: entry.name.trim(),
          organs: [...new Set(entry.organs.map((organ) => organ.trim()))]
        });
      }

      if (index.size !== EAR_ZONE_IDS.length) {
        throw new TypeError("Ear zone index does not match the SVG region IDs.");
      }

      EAR_ZONE_INDEX = index;
      EAR_ZONE_ORGANS = Object.fromEntries(
        [...index.values()]
          .filter((zone) => zone.organs.length > 0)
          .map((zone) => [zone.id, zone.organs])
      );
      return index;
    })();
  }
  return zoneIndexPromise;
}

export function getEarZone(zoneId) {
  return EAR_ZONE_INDEX.get(zoneId) || null;
}

export function selectRandomEarZoneIds() {
  const shuffled = [...EAR_ZONE_IDS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, 5);
}
