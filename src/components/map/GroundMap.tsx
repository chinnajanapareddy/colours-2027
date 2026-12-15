import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CATEGORY_COLOURS, groundMap, slots, stallById, type Slot } from "@/data";
import { pointsToPath, slotCentre, type Pt } from "@/lib/routing";
import { Icon } from "../ui/Icon";

const W = groundMap.width;
const H = groundMap.height;
const MIN_Z = 1;
const MAX_Z = 4.5;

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
  { selectedStallId, matchIds, route, onSelectStall, className },
  ref,
) {
  const [view, setView] = useState<View>(FULL);
  const viewRef = useRef(view);
  viewRef.current = view;
  const boxRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<{ dist: number; z: number } | null>(null);
  const moved = useRef(false);
  const raf = useRef(0);

  const apply = useCallback((v: View) => setView(clampView(v)), []);

  const animateTo = useCallback((target: View) => {
    cancelAnimationFrame(raf.current);
    const from = viewRef.current;
    const to = clampView(target);
    const t0 = performance.now();
    const dur = 420;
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
      focusSlot: (slot, zoom = 2.2) => {
        const c = slotCentre(slot);
        animateTo({ cx: c.x, cy: c.y, z: zoom });
      },
      reset: () => animateTo(FULL),
      focusEntrance: () => animateTo({ cx: groundMap.entrance.x + 140, cy: groundMap.entrance.y, z: 2.4 }),
    }),
    [animateTo],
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
  const { boundary, entrance, openArea } = groundMap;
  const selectedSlot = selectedStallId ? slots.find((s) => s.stallId === selectedStallId) : undefined;

  const fillFor = (s: Slot) => {
    if (s.availability === "occupied" && s.stallId) {
      const st = stallById(s.stallId);
      return CATEGORY_COLOURS[st?.categoryIds[0] ?? ""]?.hex ?? "#F28C28";
    }
    return null;
  };

  return (
    <div className={className}>
      <div
        ref={boxRef}
        className="relative size-full touch-none select-none overflow-hidden rounded-[inherit] bg-[#FFF6DE]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => zoomBy(1.6)}
      >
        <svg
          viewBox={viewBox}
          className="size-full cursor-grab active:cursor-grabbing"
          role="group"
          aria-label="Interactive warm-cream festival ground map. Drag to pan, pinch or use zoom controls."
        >
          <defs>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#F2E7CA" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#78665A" strokeOpacity=".35" strokeWidth="2" />
            </pattern>
            <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.4" fill="#78665A" fillOpacity=".18" />
            </pattern>
          </defs>

          {/* Warm cream map background */}
          <rect x="0" y="0" width={W} height={H} fill="#FFF6DE" />
          <rect
            x={boundary.x}
            y={boundary.y}
            width={boundary.width}
            height={boundary.height}
            rx="28"
            fill="url(#dots)"
            stroke="#9E2424"
            strokeOpacity=".35"
            strokeWidth="2.5"
          />

          {/* Central courtyard */}
          <rect
            x={openArea.x}
            y={openArea.y}
            width={openArea.width}
            height={openArea.height}
            rx="24"
            fill="#F5B82E"
            fillOpacity=".18"
            stroke="#F28C28"
            strokeOpacity=".45"
            strokeWidth="2"
            strokeDasharray="8 8"
          />
          <text
            x={openArea.x + openArea.width / 2}
            y={openArea.y + openArea.height / 2 + 12}
            textAnchor="middle"
            fontSize="36"
            fontWeight="700"
            fill="#9E2424"
            fillOpacity=".18"
            style={{ fontFamily: "var(--font-display)", letterSpacing: "0.14em" }}
          >
            COLOURS FOOD LAWN
          </text>

          {/* Walkways */}
          {groundMap.edges.map(([a, b]) => {
            const A = groundMap.nodes.find((n) => n.id === a)!;
            const B = groundMap.nodes.find((n) => n.id === b)!;
            return (
              <line
                key={a + b}
                x1={A.x}
                y1={A.y}
                x2={B.x}
                y2={B.y}
                stroke="#78665A"
                strokeOpacity=".3"
                strokeWidth="3"
                strokeDasharray="3 9"
                strokeLinecap="round"
              />
            );
          })}

          {/* Entrance gate */}
          <rect x={entrance.x - 6} y={entrance.gateY1} width="12" height={entrance.gateY2 - entrance.gateY1} fill="#FFF6DE" />
          <g>
            <rect x={entrance.x + 8} y={entrance.y - 22} width="122" height="44" rx="22" fill="#641919" />
            <circle cx={entrance.x + 30} cy={entrance.y} r="10" fill="#F5B82E" />
            <path d={`M${entrance.x + 25} ${entrance.y + 4}V${entrance.y - 4}h10v8`} fill="none" stroke="#241A16" strokeWidth="1.8" strokeLinecap="round" />
            <text x={entrance.x + 49} y={entrance.y - 2} fontSize="11" fontWeight="700" fill="#FFFFFF">MAIN</text>
            <text x={entrance.x + 49} y={entrance.y + 11} fontSize="11" fontWeight="700" fill="#F5B82E">ENTRANCE</text>
          </g>

          {/* Stall markers (orange indicators, tomato-red selected) */}
          {slots.map((s) => {
            const fill = fillFor(s);
            const st = s.stallId ? stallById(s.stallId) : undefined;
            const isSel = !!s.stallId && s.stallId === selectedStallId;
            const dim = matchIds !== null && (!s.stallId || !matchIds.has(s.stallId));
            const interactive = !!st;
            const markerFill = isSel ? "#D94332" : s.availability === "reserved" ? "url(#hatch)" : fill ?? "#FFFFFF";
            const darkText = !isSel && (markerFill === "#F5B82E" || markerFill === "#FFFFFF");

            return (
              <g
                key={s.id}
                role={interactive ? "button" : undefined}
                tabIndex={interactive ? 0 : -1}
                aria-label={st ? `Stall ${s.number}, ${st.name}${isSel ? ", selected" : ""}` : undefined}
                aria-pressed={interactive ? isSel : undefined}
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
                style={{ cursor: interactive ? "pointer" : "default", opacity: dim ? 0.28 : 1, transition: "opacity .25s" }}
              >
                {isSel && <rect x={s.x - 5} y={s.y - 5} width={s.width + 10} height={s.height + 10} rx="14" fill="none" stroke="#D94332" strokeWidth="3.5" />}
                <rect
                  x={s.x}
                  y={s.y}
                  width={s.width}
                  height={s.height}
                  rx="10"
                  fill={markerFill}
                  stroke={isSel ? "#FFFFFF" : "#241A16"}
                  strokeOpacity={isSel ? 1 : 0.25}
                  strokeWidth={isSel ? 2.5 : 1.5}
                  strokeDasharray={s.availability === "available" ? "5 4" : undefined}
                />
                <text
                  x={s.x + s.width / 2}
                  y={s.y + s.height / 2 + 6}
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fill={darkText ? "#241A16" : "#FFFFFF"}
                  fillOpacity={s.availability === "available" ? 0.45 : 1}
                  style={{ fontFamily: "var(--font-sans)", pointerEvents: "none" }}
                >
                  {s.number}
                </text>
                {interactive && <rect x={s.x - 4} y={s.y - 4} width={s.width + 8} height={s.height + 8} fill="transparent" />}
              </g>
            );
          })}

          {/* Tomato-red route */}
          {route && route.length > 1 && (
            <g style={{ pointerEvents: "none" }}>
              <path d={pointsToPath(route)} fill="none" stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
              <path d={pointsToPath(route)} fill="none" stroke="#D94332" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="12 10">
                <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.9s" repeatCount="indefinite" />
              </path>
              <circle cx={route[0].x} cy={route[0].y} r="8" fill="#641919" stroke="#F5B82E" strokeWidth="3" />
            </g>
          )}

          {/* Selected pulse */}
          {selectedSlot && (
            <g style={{ pointerEvents: "none" }}>
              <g transform={`translate(${selectedSlot.x + selectedSlot.width / 2} ${selectedSlot.y + selectedSlot.height / 2})`}>
                <circle r="16" fill="#D94332" fillOpacity=".45">
                  <animate attributeName="r" values="14;44;14" dur="2.2s" repeatCount="indefinite" />
                  <animate attributeName="fill-opacity" values=".55;0;.55" dur="2.2s" repeatCount="indefinite" />
                </circle>
              </g>
              <SelectedLabel slot={selectedSlot} />
            </g>
          )}
        </svg>

        {/* Professional navigation controls */}
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <MapBtn label="Zoom in" onClick={() => zoomBy(1.5)} icon="plus" />
          <MapBtn label="Zoom out" onClick={() => zoomBy(1 / 1.5)} icon="minus" />
          <MapBtn label="Fit whole ground" onClick={() => animateTo(FULL)} icon="expand" />
          <MapBtn label="Go to Main Entrance" onClick={() => animateTo({ cx: groundMap.entrance.x + 140, cy: groundMap.entrance.y, z: 2.4 })} icon="door" />
        </div>
        <p className="pointer-events-none absolute bottom-3 left-3 rounded-full border border-[#241A16]/12 bg-white/90 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#241A16] shadow-sm backdrop-blur">
          {view.z > 1.05 ? `${view.z.toFixed(1)}×` : "Drag · pinch · tap a stall"}
        </p>
      </div>
    </div>
  );
});

function SelectedLabel({ slot }: { slot: Slot }) {
  const st = slot.stallId ? stallById(slot.stallId) : undefined;
  if (!st) return null;
  const label = st.name.length > 22 ? st.name.slice(0, 21) + "…" : st.name;
  const w = Math.max(125, label.length * 9 + 24);
  const cx = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, slot.x + slot.width / 2));
  const y = slot.side === "top" ? slot.y + slot.height + 12 : slot.y - 46;
  return (
    <g transform={`translate(${cx - w / 2} ${y})`}>
      <rect width={w} height="34" rx="17" fill="#D94332" stroke="#FFFFFF" strokeWidth="2" />
      <text x={w / 2} y="22" textAnchor="middle" fontSize="14" fontWeight="700" fill="#FFFFFF">
        {label}
      </text>
    </g>
  );
}

function MapBtn({ label, onClick, icon }: { label: string; onClick: () => void; icon: "plus" | "minus" | "expand" | "door" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      className="tap grid size-10 place-items-center rounded-xl border border-[#241A16]/12 bg-white/95 text-[#241A16] shadow-md backdrop-blur transition hover:bg-[#F5B82E]"
    >
      <Icon name={icon} size={18} />
    </button>
  );
}
