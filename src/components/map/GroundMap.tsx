import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { slots, stallById, type Slot } from "@/data";
import { AERIAL_FACILITIES, buildAerialSlotMap, MAIN_ENTRANCE, MAP_HEIGHT, MAP_WIDTH } from "@/lib/aerialLayout";
import { pointsToPath, slotCentre, type Pt } from "@/lib/routing";
import { Icon } from "../ui/Icon";

const W = MAP_WIDTH;
const H = MAP_HEIGHT;
const MIN_Z = 0.95;
const MAX_Z = 5.5;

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
  const m = 24;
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
    const dur = 380;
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
      focusSlot: (slot, zoom = 2.6) => {
        const rect = aerialMap.get(slot.id);
        if (rect) {
          animateTo({ cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2, z: zoom });
        } else {
          const c = slotCentre(slot);
          animateTo({ cx: c.x, cy: c.y, z: zoom });
        }
      },
      reset: () => animateTo(FULL),
      focusEntrance: () => animateTo({ cx: MAIN_ENTRANCE.x, cy: MAIN_ENTRANCE.y - 45, z: 2.3 }),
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
        className="relative size-full touch-none select-none overflow-hidden rounded-[inherit] bg-[#1F120C]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => zoomBy(1.5)}
      >
        <svg
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          className="size-full cursor-grab active:cursor-grabbing"
          role="group"
          aria-label="Top-down COLOURS 2027 152-stall festival map (38 per side). Drag to pan, pinch or use zoom controls."
        >
          <defs>
            <filter id="markerShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#1A0F0A" floodOpacity="0.5" />
            </filter>
          </defs>

          {/* Exact User-Supplied Top-Down Ground Map Image — object-fit contain (xMidYMid meet), zero cropping */}
          <image
            href="/media/festival-ground-topview.jpg"
            x="0"
            y="0"
            width={W}
            height={H}
            preserveAspectRatio="xMidYMid meet"
          />

          {/* Subtle perimeter promenade outline just inside stalls (center stays completely open) */}
          <rect
            x="82"
            y="116"
            width="860"
            height="340"
            rx="12"
            fill="none"
            stroke="#FFF6DE"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            strokeDasharray="4 6"
            pointerEvents="none"
          />

          {/* Entrance Anchor Click Target on the illustrated COLOURS '27 Main Entrance Arch */}
          <g
            onClick={() => animateTo({ cx: MAIN_ENTRANCE.x, cy: MAIN_ENTRANCE.y - 45, z: 2.3 })}
            style={{ cursor: "pointer" }}
          >
            <title>COLOURS &apos;27 Main Entrance — Click to focus entrance</title>
            <rect x={MAIN_ENTRANCE.x - 42} y={534} width="84" height="18" rx="9" fill="#641919" stroke="#FACC15" strokeWidth="1.2" />
            <text x={MAIN_ENTRANCE.x} y={546} textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" style={{ letterSpacing: "0.05em" }}>
              ENTRANCE ▴
            </text>
          </g>

          {/* Verified Perimeter Facility Badges */}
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
              f.kind === "washroom" ? "WC" : f.kind === "first_aid" ? "+" : f.kind === "water" ? "W" : "i";
            return (
              <g key={f.id} transform={`translate(${f.x}, ${f.y})`} filter="url(#markerShadow)">
                <title>{`${f.label}: ${f.description}`}</title>
                <rect x="-32" y="-10" width="64" height="20" rx="10" fill="#FFFFFF" fillOpacity="0.96" stroke="#241A16" strokeOpacity="0.2" strokeWidth="0.8" />
                <circle cx="-21" cy="0" r="7" fill={bg} />
                <text x="-21" y="2.8" textAnchor="middle" fontSize="7" fontWeight="900" fill="#FFFFFF">
                  {badge}
                </text>
                <text x="-10" y="2.8" fontSize="7.2" fontWeight="800" fill="#241A16">
                  {f.label}
                </text>
              </g>
            );
          })}

          {/* All 152 Independent Interactive Stall Overlays (38 Top, 38 Bottom, 38 Left, 38 Right) */}
          {slots.map((s) => {
            const rect = aerialMap.get(s.id);
            if (!rect) return null;
            const st = s.stallId ? stallById(s.stallId) : undefined;
            const isSel = !!s.stallId && s.stallId === selectedStallId;
            const dim = matchIds !== null && (!s.stallId || !matchIds.has(s.stallId));
            const isConfirmed = st && st.allocationStatus === "confirmed" && st.status === "active";
            const isGame = st?.mainCategory === "games" || s.zone === "game_zone";
            const isVerticalEdge = rect.side === "left" || rect.side === "right";

            // Required Status Colour System:
            // Selected -> Bright Pink (#EC4899) with Yellow (#FACC15) highlight ring
            // Confirmed Food -> Orange (#F97316)
            // Confirmed Games -> Blue (#2563EB)
            // Pending Allocation -> Light Grey (#E5E7EB)
            const fill = isSel
              ? "#EC4899"
              : !isConfirmed
                ? "#E5E7EB"
                : isGame
                  ? "#2563EB"
                  : "#F97316";

            const textColor = isSel || isConfirmed ? "#FFFFFF" : "#1F2937";
            const strokeColor = isSel ? "#FACC15" : isConfirmed ? "#FFFFFF" : "#6B7280";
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
                style={{ cursor: "pointer", opacity: dim ? 0.2 : 1, transition: "opacity .2s" }}
              >
                <title>
                  {`Stall #${numText} (${rect.side.toUpperCase()})${st ? ` · ${st.name} (${isConfirmed ? (st.mainCategory ?? "food").toUpperCase() : "Pending Allocation"})` : ""}`}
                </title>
                {isSel && (
                  <rect
                    x={rect.x - 2.2}
                    y={rect.y - 2.2}
                    width={rect.w + 4.4}
                    height={rect.h + 4.4}
                    rx="4.5"
                    fill="none"
                    stroke="#FACC15"
                    strokeWidth="2"
                  />
                )}
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={rect.w}
                  height={rect.h}
                  rx={isVerticalEdge ? "2.2" : "3.5"}
                  fill={fill}
                  fillOpacity={isSel ? 1 : isConfirmed ? 0.96 : 0.9}
                  stroke={strokeColor}
                  strokeOpacity={isSel ? 1 : isConfirmed ? 0.95 : 0.75}
                  strokeWidth={isSel ? 1.5 : isConfirmed ? 1 : 0.7}
                />
                <text
                  x={rect.x + rect.w / 2}
                  y={rect.y + rect.h / 2 + (isVerticalEdge ? 2.2 : 2.8)}
                  textAnchor="middle"
                  fontSize={isVerticalEdge ? "6.6" : numText.length >= 3 ? "7.2" : "8.2"}
                  fontWeight="900"
                  fill={textColor}
                  style={{ fontFamily: "var(--font-sans)", pointerEvents: "none" }}
                >
                  {numText}
                </text>
              </g>
            );
          })}

          {/* Verified Walking Route From Main Entrance */}
          {route && route.length > 1 && (
            <g style={{ pointerEvents: "none" }}>
              <path
                d={pointsToPath(route)}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.92"
              />
              <path
                d={pointsToPath(route)}
                fill="none"
                stroke="#EC4899"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="7 5"
              >
                <animate attributeName="stroke-dashoffset" from="12" to="0" dur="0.7s" repeatCount="indefinite" />
              </path>
              <circle cx={route[0].x} cy={route[0].y} r="5.5" fill="#FACC15" stroke="#641919" strokeWidth="2" />
            </g>
          )}

          {/* Animated Pink + Yellow Pulse Beacon + Floating Pill for Selected Stall */}
          {selectedRect && selectedSlot && (
            <g style={{ pointerEvents: "none" }}>
              <g transform={`translate(${selectedRect.x + selectedRect.w / 2} ${selectedRect.y + selectedRect.h / 2})`}>
                <circle r="10" fill="#FACC15" fillOpacity=".55">
                  <animate attributeName="r" values="8;24;8" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="fill-opacity" values=".65;0;.65" dur="1.8s" repeatCount="indefinite" />
                </circle>
              </g>
              <SelectedLabel slot={selectedSlot} rect={selectedRect} />
            </g>
          )}
        </svg>

        {/* Top-left Compass + Zoom Controls (clear of perimeter markers) */}
        <div className="absolute left-2.5 top-2.5 flex flex-col items-center gap-1.5 sm:left-3 sm:top-3 sm:gap-2">
          <div className="grid size-8 place-items-center rounded-full border border-white/30 bg-[#241A16]/85 text-[8px] font-black text-white shadow-lg backdrop-blur sm:size-9">
            <div className="leading-none text-center">
              <div className="text-[#FACC15]">N</div>
              <div className="text-[6.5px] text-white/75">W·E</div>
            </div>
          </div>
          <MapBtn label="Zoom in" onClick={() => zoomBy(1.45)} icon="plus" />
          <MapBtn label="Zoom out" onClick={() => zoomBy(1 / 1.45)} icon="minus" />
          <MapBtn label="Locate Main Entrance" onClick={() => animateTo({ cx: MAIN_ENTRANCE.x, cy: MAIN_ENTRANCE.y - 45, z: 2.3 })} icon="door" />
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
        <div className="absolute right-2.5 top-2.5 z-10 flex flex-col items-end gap-1 sm:right-3 sm:top-3">
          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            onPointerDown={(e) => e.stopPropagation()}
            className="rounded-xl border border-[#241A16]/15 bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-[#241A16] shadow-md backdrop-blur sm:hidden"
          >
            {showLegend ? "Hide Legend" : "Legend"}
          </button>
          {showLegend && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="w-36 rounded-2xl border border-[#241A16]/15 bg-white/95 p-2.5 text-[10.5px] text-[#241A16] shadow-xl backdrop-blur sm:w-40 sm:p-3 sm:text-[11px]"
            >
              <div className="mb-1.5 font-black text-[11px] uppercase tracking-wider text-[#641919]">
                152 Stalls (38/Side)
              </div>
              <ul className="space-y-1 font-semibold">
                <li className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded bg-[#F97316]" /> Food (Orange)
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded bg-[#2563EB]" /> Games (Blue)
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded bg-[#E5E7EB] border border-gray-500" /> Pending (Grey)
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded bg-[#EC4899] ring-2 ring-[#FACC15]" /> Selected
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Bottom-left live zoom badge */}
        <p className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full border border-white/25 bg-[#241A16]/85 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-wider text-[#FFF6DE] shadow-md backdrop-blur sm:bottom-3 sm:left-3 sm:text-[10px]">
          {view.z > 1.05 ? `${view.z.toFixed(1)}× · ` : ""}152 Stalls · Drag / Pinch / Tap any stall
        </p>
      </div>
    </div>
  );
});

function SelectedLabel({ slot, rect }: { slot: Slot; rect: { x: number; y: number; w: number; h: number; side: string } }) {
  const st = slot.stallId ? stallById(slot.stallId) : undefined;
  const label = st ? `#${slot.stallNumber ?? slot.number} ${st.name}` : `Stall #${slot.stallNumber ?? slot.number}`;
  const trimmed = label.length > 26 ? `${label.slice(0, 25)}…` : label;
  const w = Math.max(108, trimmed.length * 5.6 + 18);
  const cx = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, rect.x + rect.w / 2));
  const y = rect.side === "top" ? rect.y + rect.h + 8 : rect.y - 26;
  return (
    <g transform={`translate(${cx - w / 2} ${y})`} filter="url(#markerShadow)">
      <rect width={w} height="22" rx="11" fill="#EC4899" stroke="#FACC15" strokeWidth="1.6" />
      <text x={w / 2} y="14" textAnchor="middle" fontSize="8.8" fontWeight="800" fill="#FFFFFF">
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
      className="tap grid size-8 place-items-center rounded-xl border border-[#241A16]/15 bg-white/95 text-[#241A16] shadow-lg backdrop-blur transition hover:bg-[#FACC15] sm:size-9"
    >
      <Icon name={icon} size={15} />
    </button>
  );
}
