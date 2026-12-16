import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { slots, stallById, type Slot } from "@/data";
import { AERIAL_FACILITIES, buildAerialSlotMap, MAIN_ENTRANCE, MAP_HEIGHT, MAP_WIDTH } from "@/lib/aerialLayout";
import { pointsToPath, slotCentre, type Pt } from "@/lib/routing";
import { Icon } from "../ui/Icon";

const W = MAP_WIDTH;
const H = MAP_HEIGHT;
const MIN_Z = 0.9;
const MAX_Z = 5.0;

interface View {
  cx: number;
  cy: number;
  z: number;
}
const FULL: View = { cx: W / 2, cy: H / 2, z: 1 };

export interface GroundMapHandle {
  focusSlot: (slot: Slot, zoom?: number) => void;
  reset: () => void;
  focusEntrance: () => void;
}

interface Props {
  selectedStallId: string | null;
  matchIds: Set<string> | null;
  route: Pt[] | null;
  onSelectStall: (id: string | null) => void;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  className?: string;
}

const clampView = (v: View): View => {
  const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z));
  const hw = W / z / 2;
  const hh = H / z / 2;
  const m = 40;
  return {
    z,
    cx: Math.min(W + m - hw, Math.max(-m + hw, v.cx)),
    cy: Math.min(H + m - hh, Math.max(-m + hh, v.cy)),
  };
};

export const GroundMap = forwardRef<GroundMapHandle, Props>(function GroundMap(
  { selectedStallId, matchIds, route, onSelectStall, fullscreen, onToggleFullscreen, className },
  ref,
) {
  const [view, setView] = useState<View>(FULL);
  const [showLegend, setShowLegend] = useState(true);
  const viewRef = useRef(view);
  viewRef.current = view;
  const boxRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{ dist: number; z: number } | null>(null);
  const moved = useRef(false);
  const raf = useRef(0);

  const aerialMap = useMemo(() => buildAerialSlotMap(slots), []);

  const apply = useCallback((v: View) => setView(clampView(v)), []);

  const animateTo = useCallback((target: View) => {
    cancelAnimationFrame(raf.current);
    const from = viewRef.current;
    const to = clampView(target);
    const t0 = performance.now();
    const dur = 400;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      setView({
        cx: from.cx + (to.cx - from.cx) * e,
        cy: from.cy + (to.cy - from.cy) * e,
        z: from.z + (to.z - from.z) * e,
      });
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useImperativeHandle(
    ref,
    () => ({
      focusSlot: (slot, zoom = 2.4) => {
        const rect = aerialMap.get(slot.id);
        if (rect) {
          animateTo({ cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2, z: zoom });
        } else {
          const c = slotCentre(slot);
          animateTo({ cx: c.x, cy: c.y, z: zoom });
        }
      },
      reset: () => animateTo(FULL),
      focusEntrance: () => animateTo({ cx: MAIN_ENTRANCE.x, cy: MAIN_ENTRANCE.y - 45, z: 2.2 }),
    }),
    [aerialMap, animateTo],
  );

  const unitsPerPx = () => {
    const el = boxRef.current;
    if (!el) return 1;
    const r = el.getBoundingClientRect();
    const fit = Math.min(r.width / W, r.height / H);
    return 1 / (fit * viewRef.current.z);
  };

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = viewRef.current;
      const nz = v.z * Math.exp(-e.deltaY * 0.0016);
      apply({ ...v, z: nz });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [apply]);

  const onPointerDown = (e: React.PointerEvent) => {
    cancelAnimationFrame(raf.current);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), z: viewRef.current.z };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = Array.from(pointers.current.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      apply({ ...viewRef.current, z: gesture.current.z * (d / gesture.current.dist) });
      moved.current = true;
    } else if (pointers.current.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      if (Math.abs(dx) + Math.abs(dy) > 0) {
        if (!moved.current && Math.hypot(dx, dy) < 3) return;
        if (!moved.current) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        moved.current = true;
        const u = unitsPerPx();
        const v = viewRef.current;
        apply({ ...v, cx: v.cx - dx * u, cy: v.cy - dy * u });
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
  };

  const zoomBy = (f: number) => animateTo({ ...viewRef.current, z: viewRef.current.z * f });

  const vbW = W / view.z;
  const vbH = H / view.z;
  const viewBox = `${view.cx - vbW / 2} ${view.cy - vbH / 2} ${vbW} ${vbH}`;

  const selectedSlot = selectedStallId ? slots.find((s) => s.stallId === selectedStallId) : undefined;
  const selectedRect = selectedSlot ? aerialMap.get(selectedSlot.id) ?? null : null;

  return (
    <div className={className}>
      <div
        ref={boxRef}
        className="relative size-full touch-none select-none overflow-hidden rounded-[inherit] bg-[#2B1D16]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => zoomBy(1.5)}
      >
        <svg
          viewBox={viewBox}
          className="size-full cursor-grab active:cursor-grabbing"
          role="group"
          aria-label="Realistic aerial top-view 152-stall COLOURS 2027 ground map. Drag to pan, pinch or use zoom controls."
        >
          <defs>
            <filter id="markerShadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#1A0F0A" floodOpacity="0.45" />
            </filter>
            <radialGradient id="edgeVignette" cx="50%" cy="50%" r="72%">
              <stop offset="68%" stopColor="#000000" stopOpacity="0" />
              <stop offset="100%" stopColor="#140A06" stopOpacity="0.45" />
            </radialGradient>
          </defs>

          {/* Actual Aditya University aerial festival ground photograph */}
          <image
            href="/media/festival-ground-aerial.jpg"
            x="0"
            y="0"
            width={W}
            height={H}
            preserveAspectRatio="xMidYMid slice"
          />

          {/* Subtle outer framing tint keeping central reddish-brown ground bright & open */}
          <rect x="0" y="0" width={W} height={H} fill="url(#edgeVignette)" pointerEvents="none" />

          {/* Clean perimeter pathway guide inside the boundary ring (center remains 100% open) */}
          <polygon
            points="272,226 1328,226 1390,664 210,664"
            fill="none"
            stroke="#FFF6DE"
            strokeOpacity="0.42"
            strokeWidth="2.5"
            strokeDasharray="6 8"
            pointerEvents="none"
          />

          {/* Main Entrance Archway Indicator (Front / Bottom Center) */}
          <g
            onClick={() => animateTo({ cx: MAIN_ENTRANCE.x, cy: MAIN_ENTRANCE.y - 40, z: 2.2 })}
            style={{ cursor: "pointer" }}
          >
            <rect
              x={MAIN_ENTRANCE.x - 16}
              y={672}
              width="32"
              height="42"
              rx="8"
              fill="#F5B82E"
              stroke="#641919"
              strokeWidth="2.5"
            />
            <path
              d={`M${MAIN_ENTRANCE.x} ${704} V${684} M${MAIN_ENTRANCE.x - 7} ${691} L${MAIN_ENTRANCE.x} ${682} L${MAIN_ENTRANCE.x + 7} ${691}`}
              fill="none"
              stroke="#641919"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x={MAIN_ENTRANCE.x - 86}
              y={724}
              width="172"
              height="34"
              rx="17"
              fill="#641919"
              stroke="#FFFFFF"
              strokeWidth="2"
              filter="url(#markerShadow)"
            />
            <text
              x={MAIN_ENTRANCE.x}
              y={746}
              textAnchor="middle"
              fontSize="13"
              fontWeight="800"
              fill="#FFFFFF"
              style={{ letterSpacing: "0.06em" }}
            >
              MAIN ENTRANCE
            </text>
          </g>

          {/* Verified Perimeter Facility Markers */}
          {AERIAL_FACILITIES.filter((f) => f.kind !== "entrance").map((f) => {
            const bg =
              f.kind === "washroom"
                ? "#4F46E5"
                : f.kind === "first_aid"
                  ? "#DC2626"
                  : f.kind === "water"
                    ? "#0284C7"
                    : "#7C3AED";
            const badge =
              f.kind === "washroom" ? "WC" : f.kind === "first_aid" ? "+" : f.kind === "water" ? "H₂O" : "i";
            return (
              <g key={f.id} transform={`translate(${f.x}, ${f.y})`} filter="url(#markerShadow)">
                <title>{`${f.label}: ${f.description}`}</title>
                <rect x="-44" y="-14" width="88" height="28" rx="14" fill="#FFFFFF" fillOpacity="0.96" />
                <circle cx="-28" cy="0" r="10" fill={bg} />
                <text x="-28" y="4" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF">
                  {badge}
                </text>
                <text x="-13" y="3.5" fontSize="9.5" fontWeight="800" fill="#241A16">
                  {f.label}
                </text>
              </g>
            );
          })}

          {/* All 152 Perimeter Stall Markers */}
          {slots.map((s) => {
            const rect = aerialMap.get(s.id);
            if (!rect) return null;
            const st = s.stallId ? stallById(s.stallId) : undefined;
            const isSel = !!s.stallId && s.stallId === selectedStallId;
            const dim = matchIds !== null && (!s.stallId || !matchIds.has(s.stallId));
            const isConfirmed = st && st.allocationStatus === "confirmed" && st.status === "active";
            const isGame = st?.mainCategory === "games" || s.zone === "game_zone";

            // Required Colour System:
            // Selected -> Hot Pink (#EC4899)
            // Confirmed Food -> Vibrant Orange (#F97316)
            // Confirmed Game -> Electric Blue (#0284C7)
            // Pending Allocation -> Neutral Grey (#94A3B8)
            const fill = isSel
              ? "#EC4899"
              : !isConfirmed
                ? "#94A3B8"
                : isGame
                  ? "#0284C7"
                  : "#F97316";

            const numText = s.stallNumber ?? s.number;

            return (
              <g
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={`Stall #${numText}${st ? `, ${st.name}` : ""}${isConfirmed ? "" : ", Pending Allocation"}${isSel ? ", selected" : ""}`}
                aria-pressed={isSel}
                onClick={() => {
                  if (moved.current) return;
                  if (st) onSelectStall(isSel ? null : st.id);
                }}
                onKeyDown={(e) => {
                  if (st && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onSelectStall(isSel ? null : st.id);
                  }
                }}
                filter={isSel || isConfirmed ? "url(#markerShadow)" : undefined}
                style={{ cursor: "pointer", opacity: dim ? 0.22 : 1, transition: "opacity .2s" }}
              >
                <title>
                  {`Stall #${numText}${st ? ` · ${st.name} (${isConfirmed ? (st.mainCategory ?? "food").toUpperCase() : "Pending Allocation"})` : ""}`}
                </title>
                {isSel && (
                  <rect
                    x={rect.x - 3}
                    y={rect.y - 3}
                    width={rect.w + 6}
                    height={rect.h + 6}
                    rx="7"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                )}
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={rect.w}
                  height={rect.h}
                  rx="4.5"
                  fill={fill}
                  fillOpacity={isConfirmed || isSel ? 0.96 : 0.88}
                  stroke="#FFFFFF"
                  strokeOpacity={isSel ? 1 : isConfirmed ? 0.92 : 0.65}
                  strokeWidth={isSel ? 2 : 1.1}
                  strokeDasharray={!isConfirmed && !isSel ? "2.5 2" : undefined}
                />
                <text
                  x={rect.x + rect.w / 2}
                  y={rect.y + rect.h / 2 + 3.8}
                  textAnchor="middle"
                  fontSize={numText.length >= 3 ? "9.5" : "10.5"}
                  fontWeight="800"
                  fill="#FFFFFF"
                  style={{ fontFamily: "var(--font-sans)", pointerEvents: "none" }}
                >
                  {numText}
                </text>
              </g>
            );
          })}

          {/* Verified Perimeter Walking Route */}
          {route && route.length > 1 && (
            <g style={{ pointerEvents: "none" }}>
              <path
                d={pointsToPath(route)}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.92"
              />
              <path
                d={pointsToPath(route)}
                fill="none"
                stroke="#EC4899"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="10 8"
              >
                <animate attributeName="stroke-dashoffset" from="18" to="0" dur="0.8s" repeatCount="indefinite" />
              </path>
              <circle cx={route[0].x} cy={route[0].y} r="7" fill="#641919" stroke="#F5B82E" strokeWidth="2.5" />
            </g>
          )}

          {/* Selected Stall Beacon + Floating Pill */}
          {selectedRect && selectedSlot && (
            <g style={{ pointerEvents: "none" }}>
              <g transform={`translate(${selectedRect.x + selectedRect.w / 2} ${selectedRect.y + selectedRect.h / 2})`}>
                <circle r="14" fill="#EC4899" fillOpacity=".48">
                  <animate attributeName="r" values="12;34;12" dur="2s" repeatCount="indefinite" />
                  <animate attributeName="fill-opacity" values=".6;0;.6" dur="2s" repeatCount="indefinite" />
                </circle>
              </g>
              <SelectedLabel slot={selectedSlot} rect={selectedRect} />
            </g>
          )}
        </svg>

        {/* Top-left Compass + Zoom Controls */}
        <div className="absolute left-3 top-3 flex flex-col items-center gap-2">
          <div className="grid size-10 place-items-center rounded-full border border-white/25 bg-[#241A16]/85 text-[9px] font-black text-white shadow-lg backdrop-blur">
            <div className="leading-none text-center">
              <div className="text-[#F5B82E]">N</div>
              <div className="mt-0.5 text-[7px] text-white/75">W·E</div>
            </div>
          </div>
          <MapBtn label="Zoom in" onClick={() => zoomBy(1.45)} icon="plus" />
          <MapBtn label="Zoom out" onClick={() => zoomBy(1 / 1.45)} icon="minus" />
          <MapBtn label="Locate Main Entrance" onClick={() => animateTo({ cx: MAIN_ENTRANCE.x, cy: MAIN_ENTRANCE.y - 45, z: 2.2 })} icon="door" />
          <MapBtn label="Reset full 152-stall view" onClick={() => animateTo(FULL)} icon="expand" />
          {onToggleFullscreen && (
            <MapBtn
              label={fullscreen ? "Exit fullscreen" : "Fullscreen map"}
              onClick={onToggleFullscreen}
              icon={fullscreen ? "close" : "zoomIn"}
            />
          )}
        </div>

        {/* Top-right Legend Card */}
        <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            onPointerDown={(e) => e.stopPropagation()}
            className="rounded-xl border border-[#241A16]/15 bg-white/95 px-3 py-1.5 text-[11px] font-extrabold text-[#241A16] shadow-md backdrop-blur sm:hidden"
          >
            {showLegend ? "Hide Legend" : "Legend"}
          </button>
          {showLegend && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="w-40 rounded-2xl border border-[#241A16]/15 bg-white/95 p-3 text-[11px] text-[#241A16] shadow-xl backdrop-blur"
            >
              <div className="mb-2 font-black text-xs uppercase tracking-wider text-[#641919]">Legend</div>
              <ul className="space-y-1.5 font-semibold">
                <li className="flex items-center gap-2">
                  <span className="size-3.5 shrink-0 rounded bg-[#F97316]" /> Food Stall
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3.5 shrink-0 rounded bg-[#0284C7]" /> Game Stall
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3.5 shrink-0 rounded bg-[#94A3B8] border border-dashed border-stone-500" /> Pending Stall
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3.5 shrink-0 rounded bg-[#EC4899]" /> Selected Stall
                </li>
                <li className="my-1 border-t border-stone-200 pt-1 flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full bg-[#641919] text-[8px] font-black text-white">G</span> Entrance
                </li>
                <li className="flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full bg-[#4F46E5] text-[7px] font-black text-white">WC</span> Washroom
                </li>
                <li className="flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full bg-[#DC2626] text-[9px] font-black text-white">+</span> First Aid
                </li>
                <li className="flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full bg-[#0284C7] text-[7px] font-black text-white">H₂O</span> Water
                </li>
                <li className="flex items-center gap-2">
                  <span className="grid size-4 place-items-center rounded-full bg-[#7C3AED] text-[8px] font-black text-white">i</span> Info Desk
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Bottom-left live zoom badge */}
        <p className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-white/20 bg-[#241A16]/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FFF6DE] shadow-md backdrop-blur">
          {view.z > 1.05 ? `${view.z.toFixed(1)}× · ` : ""}152 Stalls · Drag / Pinch / Tap any marker
        </p>
      </div>
    </div>
  );
});

function SelectedLabel({ slot, rect }: { slot: Slot; rect: { x: number; y: number; w: number; h: number; side: string } }) {
  const st = slot.stallId ? stallById(slot.stallId) : undefined;
  const label = st ? `#${slot.stallNumber ?? slot.number} ${st.name}` : `Stall #${slot.stallNumber ?? slot.number}`;
  const trimmed = label.length > 26 ? `${label.slice(0, 25)}…` : label;
  const w = Math.max(142, trimmed.length * 7.8 + 22);
  const cx = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, rect.x + rect.w / 2));
  const y = rect.side === "top" ? rect.y + rect.h + 10 : rect.y - 38;
  return (
    <g transform={`translate(${cx - w / 2} ${y})`} filter="url(#markerShadow)">
      <rect width={w} height="30" rx="15" fill="#EC4899" stroke="#FFFFFF" strokeWidth="2" />
      <text x={w / 2} y="19.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#FFFFFF">
        {trimmed}
      </text>
    </g>
  );
}

function MapBtn({ label, onClick, icon }: { label: string; onClick: () => void; icon: "plus" | "minus" | "expand" | "door" | "close" | "zoomIn" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      className="tap grid size-9 place-items-center rounded-xl border border-[#241A16]/15 bg-white/95 text-[#241A16] shadow-lg backdrop-blur transition hover:bg-[#F5B82E] sm:size-10"
    >
      <Icon name={icon} size={17} />
    </button>
  );
}
