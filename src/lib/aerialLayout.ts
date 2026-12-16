import type { Slot } from "@/data";

// Exact native dimensions of /public/media/festival-ground-topview.jpg (16:9)
export const MAP_WIDTH = 1024;
export const MAP_HEIGHT = 576;

export const MAIN_ENTRANCE = {
  id: "gate",
  label: "MAIN ENTRANCE",
  x: 512,
  y: 516,
  gateLeftX: 454,
  gateRightX: 570,
};

export interface AerialRect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: "top" | "right" | "bottom" | "left";
  provisional: boolean;
}

export interface AerialFacility {
  id: string;
  label: string;
  kind: "entrance" | "washroom" | "first_aid" | "water" | "info_desk";
  x: number;
  y: number;
  description: string;
}

export const AERIAL_FACILITIES: AerialFacility[] = [
  {
    id: "fac-entrance",
    label: "Main Entrance",
    kind: "entrance",
    x: 512,
    y: 516,
    description: "COLOURS '27 Main Entrance Archway at the front/bottom center of the festival ground.",
  },
  {
    id: "fac-info",
    label: "Info Desk",
    kind: "info_desk",
    x: 512,
    y: 410,
    description: "Visitor help desk & central canopy pavilion inside Main Entrance.",
  },
  {
    id: "fac-water-west",
    label: "Water",
    kind: "water",
    x: 108,
    y: 444,
    description: "Drinking water point at bottom-west perimeter corner.",
  },
  {
    id: "fac-water-east",
    label: "Water",
    kind: "water",
    x: 916,
    y: 444,
    description: "Drinking water point at bottom-east perimeter corner.",
  },
  {
    id: "fac-first-aid",
    label: "First Aid",
    kind: "first_aid",
    x: 108,
    y: 128,
    description: "First-aid & safety station at top-west perimeter corner.",
  },
  {
    id: "fac-washroom",
    label: "Washrooms",
    kind: "washroom",
    x: 916,
    y: 128,
    description: "Campus washrooms & restroom access at top-east perimeter corner.",
  },
];

// Exact 38 stalls per side => 38 × 4 = 152 perimeter positions
const PER_SIDE_CAP = 38;

function numericSlotIndex(slot: Slot, fallbackIndex: number): number {
  const n = Number((slot.stallNumber ?? slot.number).replace(/\D/g, ""));
  return Number.isFinite(n) && n > 0 ? n : fallbackIndex + 1;
}

/**
 * Maps all 152 stall records cleanly onto the illustrated canopy tents along
 * Top (38), Bottom (38), Left (38), and Right (38) of festival-ground-topview.jpg
 * while keeping the central reddish-brown ground completely open.
 */
export function buildAerialSlotMap(allSlots: Slot[]): Map<string, AerialRect> {
  const topList: Slot[] = [];
  const rightList: Slot[] = [];
  const bottomList: Slot[] = [];
  const leftList: Slot[] = [];
  const deferred: Slot[] = [];

  allSlots.forEach((s) => {
    if (s.side === "top" && topList.length < PER_SIDE_CAP) topList.push(s);
    else if (s.side === "right" && rightList.length < PER_SIDE_CAP) rightList.push(s);
    else if (s.side === "bottom" && bottomList.length < PER_SIDE_CAP) bottomList.push(s);
    else if (s.side === "left" && leftList.length < PER_SIDE_CAP) leftList.push(s);
    else deferred.push(s);
  });

  const byNum = (a: Slot, b: Slot) => numericSlotIndex(a, 0) - numericSlotIndex(b, 0);
  topList.sort(byNum);
  rightList.sort(byNum);
  bottomList.sort(byNum);
  leftList.sort(byNum);
  deferred.sort(byNum);

  // Fill remaining slots evenly up to exactly 38 per boundary
  for (const s of deferred) {
    if (topList.length < PER_SIDE_CAP) topList.push(s);
    else if (rightList.length < PER_SIDE_CAP) rightList.push(s);
    else if (bottomList.length < PER_SIDE_CAP) bottomList.push(s);
    else leftList.push(s);
  }

  const out = new Map<string, AerialRect>();

  // Top canopy row: 38 stalls across x = 74..950, y = 80..104
  const topSpan = 876;
  const topPitch = topSpan / Math.max(1, topList.length);
  const topW = Math.max(17, topPitch - 2.2);
  topList.forEach((s, idx) => {
    out.set(s.id, {
      x: 74 + idx * topPitch + (topPitch - topW) / 2,
      y: 80,
      w: topW,
      h: 24,
      side: "top",
      provisional: !s.coordinatesVerified,
    });
  });

  // Bottom canopy row: 38 stalls split evenly around COLOURS '27 Main Entrance arch (454..570)
  const bHalf = Math.ceil(bottomList.length / 2); // 19 left + 19 right
  const bLeft = bottomList.slice(0, bHalf);
  const bRight = bottomList.slice(bHalf);

  const bLeftSpan = 376; // x = 74..450
  const bLeftPitch = bLeftSpan / Math.max(1, bLeft.length);
  const bLeftW = Math.max(15.5, bLeftPitch - 1.9);
  bLeft.forEach((s, idx) => {
    out.set(s.id, {
      x: 74 + idx * bLeftPitch + (bLeftPitch - bLeftW) / 2,
      y: 466,
      w: bLeftW,
      h: 24,
      side: "bottom",
      provisional: !s.coordinatesVerified,
    });
  });

  const bRightSpan = 376; // x = 574..950
  const bRightPitch = bRightSpan / Math.max(1, bRight.length);
  const bRightW = Math.max(15.5, bRightPitch - 1.9);
  bRight.forEach((s, idx) => {
    out.set(s.id, {
      x: 574 + idx * bRightPitch + (bRightPitch - bRightW) / 2,
      y: 466,
      w: bRightW,
      h: 24,
      side: "bottom",
      provisional: !s.coordinatesVerified,
    });
  });

  // Left canopy column: 38 stalls stacked cleanly inside left canopy strip x = 40..72, y = 107..463
  const leftSpanY = 356;
  const leftPitchY = leftSpanY / Math.max(1, leftList.length);
  const leftH = Math.max(7.6, leftPitchY - 1.1);
  leftList.forEach((s, idx) => {
    out.set(s.id, {
      x: 40,
      y: 107 + idx * leftPitchY + (leftPitchY - leftH) / 2,
      w: 31,
      h: leftH,
      side: "left",
      provisional: !s.coordinatesVerified,
    });
  });

  // Right canopy column: 38 stalls stacked cleanly inside right canopy strip x = 953..984, y = 107..463
  const rightSpanY = 356;
  const rightPitchY = rightSpanY / Math.max(1, rightList.length);
  const rightH = Math.max(7.6, rightPitchY - 1.1);
  rightList.forEach((s, idx) => {
    out.set(s.id, {
      x: 953,
      y: 107 + idx * rightPitchY + (rightPitchY - rightH) / 2,
      w: 31,
      h: rightH,
      side: "right",
      provisional: !s.coordinatesVerified,
    });
  });

  return out;
}
