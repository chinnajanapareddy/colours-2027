import {
  ArrowsDownUpIcon,
  BusIcon,
  CarIcon,
  CrosshairIcon,
  DropIcon,
  FirstAidIcon,
  InfoIcon,
  MinusIcon,
  PlusIcon,
  SignInIcon,
  ToiletIcon,
  type Icon,
} from "@phosphor-icons/react";
import { animate, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { boundary, buildings, grounds, roads } from "@/data/campus";
import { EVENTS } from "@/data/events";
import { PLACE, PLACES, type Place, type PlaceId, type ServiceIcon } from "@/data/places";
import { STRAND, tint, type StrandId } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { distanceLabel, walk } from "@/lib/route";
import { DAYS, festivalNow, type Day } from "@/lib/time";
import { cn } from "@/utils/cn";
import { EventRow, Title } from "./ui";

const WORLD = { x0: -285, y0: -400, x1: 505, y1: 402 };
const MAX = 6;

const ICONS: Record<ServiceIcon, Icon> = {
  gate: SignInIcon,
  help: InfoIcon,
  aid: FirstAidIcon,
  parking: CarIcon,
  bus: BusIcon,
  water: DropIcon,
  wc: ToiletIcon,
};

/** What each hall is mostly used for. */
const HALL_STRAND: Partial<Record<PlaceId, StrandId>> = {
  visves: "dance",
  ratan: "art",
  ramanujan: "music",
  newton: "stage",
  cotton: "stage",
  klrao: "art",
  ramanb: "sport",
};

const strandOf = (p: Place): StrandId => p.strand ?? HALL_STRAND[p.id] ?? "art";

/** Label size for grounds, in metres, so names sit inside their field. */
const GROUND_TYPE: Partial<Record<PlaceId, [size: number, width: number]>> = {
  "main-stage": [27, 170],
  "food-street": [22, 90],
  "kl-rao-ground": [19, 130],
  "raman-ground": [16, 84],
  "bped-ground": [20, 90],
  "mango-park": [18, 118],
};

const points = (flat: number[]) => flat.reduce((s, v, i) => s + v + (i % 2 ? " " : ","), "");

interface View {
  cx: number;
  cy: number;
  k: number;
}

const Ground = ({ selected }: { selected: PlaceId }) => (
  <>
    <polygon points={points(boundary)} fill="#e4e8ee" />
    {roads.map((r, i) => (
      <polyline key={i} points={points(r.pts)} fill="none" stroke="#fff" strokeWidth={r.path ? 5 : 11} strokeLinecap="round" strokeLinejoin="round" />
    ))}
    {grounds.map((g) => (
      <polygon key={g.key} points={points(g.pts)} fill={STRAND[strandOf(PLACE[g.key as PlaceId])].hex} />
    ))}
    {buildings.map((b, i) => {
      const venue = b.key && PLACE[b.key as PlaceId]?.kind === "hall" ? (b.key as PlaceId) : null;
      return <polygon key={i} points={points(b.pts)} fill={venue ? STRAND[strandOf(PLACE[venue])].hex : "#c6ccd6"} stroke={venue === selected ? "#101114" : "none"} strokeWidth={5} />;
    })}
  </>
);

function PlaceSelect({ label, value, onChange }: { label: string; value: PlaceId; onChange: (p: PlaceId) => void }) {
  const named = (p: Place) => (p.kind === "service" && (p.icon === "water" || p.icon === "wc") ? `${p.name}, ${p.where}` : p.name);
  return (
    <label className="flex h-13 items-center gap-3 border-b border-line pr-14">
      <span className="w-11 shrink-0 text-mute">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as PlaceId)} className="h-full min-w-0 flex-1 bg-white pr-2 font-semibold text-ink outline-offset-0">
        <optgroup label="Stages and grounds">
          {PLACES.filter((p) => p.kind === "ground").map((p) => (
            <option key={p.id} value={p.id}>
              {named(p)}
            </option>
          ))}
        </optgroup>
        <optgroup label="Halls">
          {PLACES.filter((p) => p.kind === "hall").map((p) => (
            <option key={p.id} value={p.id}>
              {named(p)}
            </option>
          ))}
        </optgroup>
        <optgroup label="Useful">
          {PLACES.filter((p) => p.kind === "service").map((p) => (
            <option key={p.id} value={p.id}>
              {named(p)}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

export function CampusMap() {
  const { target, goTo } = useFestival();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ cx: 110, cy: 0, k: 1 });
  const [from, setFrom] = useState<PlaceId>("gate");
  const [to, setTo] = useState<PlaceId>("main-stage");
  const [day, setDay] = useState<Day>(() => {
    const n = festivalNow();
    return n.phase === "during" ? n.day : 1;
  });
  const flight = useRef<{ stop: () => void } | null>(null);
  const touched = useRef(false);

  const base = size.w ? Math.min(size.w / (WORLD.x1 - WORLD.x0), size.h / (WORLD.y1 - WORLD.y0)) : 1;
  const s = base * view.k;
  const tx = size.w / 2 - view.cx * s;
  const ty = size.h / 2 - view.cy * s;
  const route = useMemo(() => walk(from, to), [from, to]);

  const clamp = useCallback(
    (v: View): View => ({
      k: Math.min(MAX, Math.max(1, v.k)),
      cx: Math.min(WORLD.x1 - 60, Math.max(WORLD.x0 + 60, v.cx)),
      cy: Math.min(WORLD.y1 - 60, Math.max(WORLD.y0 + 60, v.cy)),
    }),
    [],
  );

  /** On a phone the whole campus is too small to read, so start on the festival side. */
  const home = useCallback(
    (w: number, h: number): View => {
      const b = Math.min(w / (WORLD.x1 - WORLD.x0), h / (WORLD.y1 - WORLD.y0));
      return w < 640 ? { cx: -22, cy: 60, k: Math.max(1, w / 495 / b) } : { cx: 110, cy: 0, k: 1 };
    },
    [],
  );

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      setSize({ w, h });
      if (!touched.current) setView(home(w, h));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [home]);

  const fly = useCallback(
    (next: View) => {
      flight.current?.stop();
      touched.current = true;
      setView((start) => {
        const end = clamp(next);
        flight.current = animate(0, 1, {
          duration: 0.85,
          ease: [0.22, 1, 0.36, 1],
          onUpdate: (t) => setView({ cx: start.cx + (end.cx - start.cx) * t, cy: start.cy + (end.cy - start.cy) * t, k: start.k * (end.k / start.k) ** t }),
        });
        return start;
      });
    },
    [clamp],
  );

  /** Frame the whole walk. */
  const frame = useCallback(
    (a: PlaceId, b: PlaceId) => {
      if (!size.w) return;
      const pts = walk(a, b).points.concat([[PLACE[b].x, PLACE[b].y]]);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const w = Math.max(...xs) - Math.min(...xs) + 190;
      const h = Math.max(...ys) - Math.min(...ys) + 150;
      fly({ cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, k: Math.min(2.6, Math.min(size.w / w, size.h / h) / base) });
    },
    [base, fly, size],
  );

  const choose = (id: PlaceId, start = from) => {
    const a = start === id ? (id === "gate" ? "main-stage" : "gate") : start;
    setFrom(a);
    setTo(id);
    frame(a, id);
  };

  useEffect(() => {
    if (!target) return;
    setFrom(target.from);
    setTo(target.to);
    frame(target.from, target.to);
    // Only when another section asks for directions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  /* Drag, pinch and trackpad zoom */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const zoomAt = (factor: number, px: number, py: number) =>
    setView((v) => {
      const k = Math.min(MAX, Math.max(1, v.k * factor));
      const before = base * v.k;
      const after = base * k;
      const wx = (px - size.w / 2) / before + v.cx;
      const wy = (py - size.h / 2) / before + v.cy;
      return clamp({ k, cx: wx - (px - size.w / 2) / after, cy: wy - (py - size.h / 2) / after });
    });

  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      touched.current = true;
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });

  const onMove = (e: React.PointerEvent) => {
    const prev = fingers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    if (fingers.current.size === 2) {
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1];
      const r = box.current!.getBoundingClientRect();
      const was = Math.hypot(prev.x - other.x, prev.y - other.y);
      const is = Math.hypot(next.x - other.x, next.y - other.y);
      if (was > 0) zoomAt(is / was, (next.x + other.x) / 2 - r.left, (next.y + other.y) / 2 - r.top);
    } else {
      setView((v) => clamp({ ...v, cx: v.cx - (next.x - prev.x) / s, cy: v.cy - (next.y - prev.y) / s }));
    }
    fingers.current.set(e.pointerId, next);
  };
  const lift = (e: React.PointerEvent) => fingers.current.delete(e.pointerId);

  const place = PLACE[to];
  const here = EVENTS.filter((e) => e.place === to && e.day === day).sort((a, b) => a.start - b.start);
  const d = route.points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
  const [endX, endY] = route.points[route.points.length - 1];
  const [startX, startY] = route.points[0];
  const icon = cn("grid size-11 place-items-center bg-white text-ink transition-colors hover:bg-mist");

  return (
    <section id="map" aria-labelledby="map-title" className="bg-white px-4 py-16 md:px-8 md:py-24">
      <div className="mb-7 md:mb-10">
        <Title>
          <span id="map-title">Find your way</span>
        </Title>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-10">
        <div
          ref={box}
          className="relative h-[34rem] touch-pan-y overflow-hidden bg-mist select-none lg:h-[46rem]"
          style={{ touchAction: view.k > 1.02 && touched.current ? "none" : "pan-y", cursor: "grab" }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button, a")) return;
            flight.current?.stop();
            touched.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }}
          onPointerMove={onMove}
          onPointerUp={lift}
          onPointerCancel={lift}
        >
          <svg className="absolute inset-0 size-full" role="img" aria-label={`Campus map. Route from ${PLACE[from].name} to ${place.name}.`}>
            <g transform={`translate(${tx} ${ty}) scale(${s})`}>
              <Ground selected={to} />
              <motion.path key={`${from}-${to}-case`} d={d} fill="none" stroke="#fff" strokeWidth={11 / s} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: [0.45, 0, 0.2, 1] }} />
              <motion.path key={`${from}-${to}`} d={d} fill="none" stroke="#101114" strokeWidth={5 / s} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: [0.45, 0, 0.2, 1] }} />
              <circle cx={startX} cy={startY} r={6 / s} fill="#fff" stroke="#101114" strokeWidth={4 / s} />
              <circle cx={endX} cy={endY} r={8 / s} fill="#101114" stroke="#fff" strokeWidth={3 / s} />
            </g>
          </svg>

          {size.w > 0 &&
            PLACES.map((p) => {
              const x = tx + p.x * s;
              const y = ty + p.y * s;
              if (x < -80 || y < -40 || x > size.w + 80 || y > size.h + 40) return null;
              const on = p.id === to;
              const at = { transform: `translate(${x}px, ${y}px) translate(-50%, -50%)` };
              if (p.kind === "ground") {
                const [type, width] = GROUND_TYPE[p.id]!;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => choose(p.id)}
                    aria-pressed={on}
                    className="absolute top-0 left-0 z-10 leading-[0.95] font-semibold text-(--on) decoration-2 underline-offset-4 hover:underline"
                    style={{ ...tint(strandOf(p)), ...at, width: width * s, fontSize: Math.min(30, Math.max(12, type * s)), fontStretch: on ? "118%" : "88%", transition: "font-stretch 0.6s var(--ease-widen)" }}
                  >
                    {p.label}
                  </button>
                );
              }
              if (p.kind === "hall")
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => choose(p.id)}
                    aria-pressed={on}
                    aria-label={p.name}
                    className={cn("absolute top-0 left-0 z-20 rounded-[2px] px-1.5 py-[3px] text-[0.875rem] leading-tight font-semibold whitespace-nowrap transition-[font-stretch,background-color,color] duration-500 ease-widen", on ? "z-30 bg-ink text-white" : "bg-white text-ink hover:bg-ink hover:text-white")}
                    style={{ ...at, fontStretch: on ? "110%" : "80%" }}
                  >
                    {p.label}
                  </button>
                );
              const Icon = ICONS[p.icon!];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => choose(p.id)}
                  aria-pressed={on}
                  aria-label={`${p.name}, ${p.where}`}
                  title={p.name}
                  className={cn("absolute top-0 left-0 z-10 grid size-7 place-items-center rounded-full transition-colors", on ? "z-30 bg-ink text-white" : "bg-white text-ink hover:bg-ink hover:text-white")}
                  style={at}
                >
                  <Icon size={16} weight="fill" />
                </button>
              );
            })}

          <div className="absolute top-3 right-3 z-30 flex flex-col divide-y divide-line overflow-hidden rounded-[3px]">
            <button type="button" className={icon} aria-label="Zoom in" onClick={() => fly({ ...view, k: view.k * 1.6 })}>
              <PlusIcon size={18} weight="bold" />
            </button>
            <button type="button" className={icon} aria-label="Zoom out" onClick={() => fly({ ...view, k: view.k / 1.6 })}>
              <MinusIcon size={18} weight="bold" />
            </button>
            <button type="button" className={icon} aria-label="Reset the map" onClick={() => fly(home(size.w, size.h))}>
              <CrosshairIcon size={18} weight="bold" />
            </button>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 z-30 text-[0.875rem] leading-none font-medium">
            <span className="mb-1.5 block h-1.5 border-x-2 border-b-2 border-ink" style={{ width: 100 * s }} />
            100 m
          </div>
        </div>

        <div className="flex flex-col">
          <div className="relative border-t border-line">
            <PlaceSelect label="From" value={from} onChange={(p) => { setFrom(p); if (p !== to) frame(p, to); }} />
            <PlaceSelect label="To" value={to} onChange={(p) => choose(p)} />
            <button
              type="button"
              aria-label="Swap start and destination"
              onClick={() => { setFrom(to); setTo(from); }}
              className="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 place-items-center rounded-[3px] bg-mist transition-colors hover:bg-line"
            >
              <ArrowsDownUpIcon size={18} weight="bold" />
            </button>
          </div>

          <p className="mt-5 text-[2.75rem] leading-none font-semibold tracking-[-0.03em] font-stretch-115%" aria-live="polite">
            {from === to ? "You’re here" : `${route.minutes} min walk`}
          </p>
          <p className="mt-2 leading-snug text-mute">
            {from === to ? "Pick somewhere else to start from." : `${distanceLabel(route.metres)}${route.past.length ? `, past ${route.past.slice(0, 2).map((p) => PLACE[p].name).join(" and ")}` : ""}`}
          </p>

          <div className="mt-6 border-t-2 border-ink pt-4">
            <h3 className="text-2xl leading-tight font-semibold">{place.name}</h3>
            <p className="text-mute">{place.where}</p>
            <p className="mt-2 leading-snug">{place.note}</p>
            {to === "food-street" && (
              <button type="button" onClick={() => goTo("food")} className="mt-2 font-semibold underline underline-offset-4">
                Read the menus
              </button>
            )}
          </div>

          {place.kind !== "service" && (
            <div className="mt-5">
              <div role="group" aria-label="Day" className="flex gap-1.5">
                {DAYS.map((x) => (
                  <button
                    key={x.n}
                    type="button"
                    aria-pressed={x.n === day}
                    onClick={() => setDay(x.n)}
                    className={cn("h-10 basis-0 rounded-[3px] font-semibold transition-[flex-grow,background-color,color] duration-500 ease-widen", x.n === day ? "bg-ink text-white" : "bg-mist hover:bg-line")}
                    style={{ flexGrow: x.n === day ? 2 : 1 }}
                  >
                    {x.n === day ? x.long : x.short}
                  </button>
                ))}
              </div>
              {here.length ? (
                <ul className="mt-1 divide-y divide-line" data-lenis-prevent>
                  {here.map((e) => (
                    <li key={e.id}>
                      <EventRow event={e} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-mute">Nothing scheduled here on {DAYS[day - 1].long}.</p>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="mt-4 text-[0.9375rem] leading-snug text-mute">
        Buildings and paths ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline underline-offset-4">
          OpenStreetMap contributors
        </a>
        . Stage, stall and service positions are provisional, so follow the signs on the day.
      </p>
    </section>
  );
}
