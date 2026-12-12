export const earZones = [
  {
    id: "CO10",
    zone: "Cymba Conchae",
    characteristic: "Vascular mark",
    organs: ["Kidney"],
    position: { x: 58, y: 38 },
    labelSide: "right"
  },
  {
    id: "CO12",
    zone: "Posterior Concha",
    characteristic: "Texture shift",
    organs: ["Liver"],
    position: { x: 40, y: 49 },
    labelSide: "left"
  },
  {
    id: "CO15",
    zone: "Cavum Conchae",
    characteristic: "Mild erythema",
    organs: ["Heart"],
    position: { x: 55, y: 61 },
    labelSide: "right"
  },
  {
    id: "CO4",
    zone: "Helix Crus",
    characteristic: "Spot",
    organs: ["Spine"],
    position: { x: 43, y: 70 },
    labelSide: "left"
  },
  {
    id: "CO14",
    zone: "Concha / Lobule",
    characteristic: "Tone variation",
    organs: ["Stomach"],
    position: { x: 57, y: 80 },
    labelSide: "right"
  }
];

export const EAR_ZONE_IDS = earZones.map(({ id }) => id);
