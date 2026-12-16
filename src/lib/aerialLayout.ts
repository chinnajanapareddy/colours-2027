import type { Slot } from "@/data";

export const MAP_WIDTH = 1600;
export const MAP_HEIGHT = 900;

export const MAIN_ENTRANCE = {
  id: "gate",
  label: "MAIN ENTRANCE",
  x: 800,
  y: 742,
  gateLeftX: 748,
  gateRightX: 852,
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
    x: 800,
    y: 742,
    description: "Main festival entry gate at the front/bottom center of Aditya University ground.",
  },
  {
    id: "fac-info",
    label: "Info Desk",
    kind: "info_desk",
    x: 882,
    y: 650,
    description: "Help desk, auction coordination & lost-and-found near Main Entrance.",
  },
  {
    id: "fac-water-west",
    label: "Drinking Water",
    kind: "water",
    x: 235,
    y: 648,
    description: "Safe chilled drinking water station at bottom-west perimeter.",
  },
  {
    id: "fac-water-east",
    label: "Drinking Water",
    kind: "water",
    x: 1365,
    y: 648,
    description: "Drinking water refill counter at bottom-east perimeter.",
  },
  {
    id: "fac-first-aid",
    label: "First Aid",
    kind: "first_aid",
    x: 112,
    y: 654,
    description: "Emergency first-aid and campus medical tent by the bottom-left perimeter.",
  },
  {
    id: "fac-washroom",
    label: "Washrooms",
    kind: "washroom",
    x: 1465,
    y: 232,
    description: "Campus washrooms & restroom block along the upper-east perimeter road.",
  },
];

// Partition all 152 stalls strictly around the four perimeter boundaries
// keeping the central reddish-brown ground completely open:
// Top: 46 | Right: 30 | Bottom: 46 | Left: 30  =>  152 total.
const TOP_CAP = 46;
const RIGHT_CAP = 30;
const BOTTOM_CAP = 46;
const LEFT_CAP = 30;

function numericSlotIndex(slot: Slot, fallbackIndex: number): number {
  const n = Number((slot.stallNumber ?? slot.number).replace(/\D/g, ""));
  return Number.isFinite(n) && n > 0 ? n : fallbackIndex + 1;
}

/**
 * Computes non-overlapping perimeter boxes for all 152 stalls aligned to
 * /media/festival-ground-aerial.jpg while keeping the center open.
 */
export function buildAerialSlotMap(allSlots: Slot[]): Map<string, AerialRect> {
  const topList: Slot[] = [];
  const rightList: Slot[] = [];
  const bottomList: Slot[] = [];
  const leftList: Slot[] = [];

  // 1) First place slots that already belong to an explicit boundary
  const deferred: Slot[] = [];
  allSlots.forEach((s, i) => {
    const num = numericSlotIndex(s, i);
    if (s.side === "top") topList.push(s);
    else if (s.side === "right") rightList.push(s);
    else if (s.side === "bottom") bottomList.push(s);
    else if (s.side === "left") leftList.push(s);
    else deferred.push(s);
    void num;
  });

  const byNum = (a: Slot, b: Slot) => numericSlotIndex(a, 0) - numericSlotIndex(b, 0);
  topList.sort(byNum);
  rightList.sort(byNum);
  bottomList.sort(byNum);
  leftList.sort(byNum);
  deferred.sort(byNum);

  // 2) Distribute remaining unpinned slots evenly up to perimeter capacities
  for (const s of deferred) {
    if (topList.length < TOP_CAP) topList.push(s);
    else if (rightList.length < RIGHT_CAP) rightList.push(s);
    else if (bottomList.length < BOTTOM_CAP) bottomList.push(s);
    else if (leftList.length < LEFT_CAP) leftList.push(s);
    else topList.push(s);
  }

  const out = new Map<string, AerialRect>();

  // Top boundary row: x = 250..1350, y = 186
  const topCount = Math.max(1, topList.length);
  const topSpan = 1104;
  const topPitch = topSpan / topCount;
  const topW = Math.min(25, Math.max(19, topPitch - 2.2));
  topList.forEach((s, idx) => {
    const x = 248 + idx * topPitch + (topPitch - topW) / 2;
    out.set(s.id, {
      x,
      y: 186,
      w: topW,
      h: 28,
      side: "top",
      provisional: !s.coordinatesVerified,
    });
  });

  // Bottom boundary row: split cleanly around Main Entrance (748..852) at y = 682
  const bHalf = Math.ceil(bottomList.length / 2);
  const bLeft = bottomList.slice(0, bHalf);
  const bRight = bottomList.slice(bHalf);
  const bLeftSpan = 594;
  const bLeftPitch = bLeftSpan / Math.max(1, bLeft.length);
  const bLeftW = Math.min(26, Math.max(20, bLeftPitch - 2.2));
  bLeft.forEach((s, idx) => {
    out.set(s.id, {
      x: 146 + idx * bLeftPitch + (bLeftPitch - bLeftW) / 2,
      y: 682,
      w: bLeftW,
      h: 28,
      side: "bottom",
      provisional: !s.coordinatesVerified,
    });
  });

  const bRightSpan = 594;
  const bRightPitch = bRightSpan / Math.max(1, bRight.length);
  const bRightW = Math.min(26, Math.max(20, bRightPitch - 2.2));
  bRight.forEach((s, idx) => {
    out.set(s.id, {
      x: 860 + idx * bRightPitch + (bRightPitch - bRightW) / 2,
      y: 682,
      w: bRightW,
      h: 28,
      side: "bottom",
      provisional: !s.coordinatesVerified,
    });
  });

  // Left boundary: 2 slim non-overlapping perimeter lanes slanting outward from top-left to bottom-left
  const leftRows = Math.max(1, Math.ceil(leftList.length / 2));
  const leftPitchY = 446 / leftRows;
  const leftH = Math.min(26, Math.max(20, leftPitchY - 2.6));
  leftList.forEach((s, idx) => {
    const col = idx % 2; // 0 = outer tent row, 1 = inner tent row
    const row = Math.floor(idx / 2);
    const t = leftRows > 1 ? row / (leftRows - 1) : 0;
    const baseOuterX = 216 - t * 88;
    const x = baseOuterX + col * 30;
    const y = 224 + row * leftPitchY;
    out.set(s.id, {
      x,
      y,
      w: 27,
      h: leftH,
      side: "left",
      provisional: !s.coordinatesVerified,
    });
  });

  // Right boundary: mirrors left boundary along the campus avenue treeline
  const rightRows = Math.max(1, Math.ceil(rightList.length / 2));
  const rightPitchY = 446 / rightRows;
  const rightH = Math.min(26, Math.max(20, rightPitchY - 2.6));
  rightList.forEach((s, idx) => {
    const col = idx % 2; // 0 = inner tent row, 1 = outer tent row
    const row = Math.floor(idx / 2);
    const t = rightRows > 1 ? row / (rightRows - 1) : 0;
    const baseInnerX = 1326 + t * 88;
    const x = baseInnerX + col * 30;
    const y = 224 + row * rightPitchY;
    out.set(s.id, {
      x,
      y,
      w: rightH > 0 ? 27 : 27,
      h: rightH,
      side: "right",
      provisional: !s.coordinatesVerified,
    });
  });

  return out;
}
