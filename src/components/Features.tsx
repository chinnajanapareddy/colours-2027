import { useInView } from "motion/react";
import { useRef, type ReactNode } from "react";
import { boundary, buildings, grounds } from "@/data/campus";
import { EVENTS } from "@/data/events";
import { PLACE, type PlaceId } from "@/data/places";
import { DISH_COUNT, STALLS } from "@/data/stalls";
import { STRAND, STRANDS } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { buildPlan, mix, parsePlan } from "@/lib/planner";
import { cn } from "@/utils/cn";
import { Glyph } from "./Glyph";
import { VegMark } from "./ui";

const points = (flat: number[]) => flat.reduce((s, v, i) => s + v + (i % 2 ? " " : ","), "");

/** Thursday’s real timetable, shrunk until only the colour is left. */
function MiniTimetable() {
  const day = EVENTS.filter((e) => e.day === 1).sort((a, b) => a.start - b.start);
  return (
    <svg viewBox="0 0 280 72" preserveAspectRatio="none" className="h-16 w-full md:h-20" aria-hidden="true">
      {day.map((e, i) => (
        <rect key={e.id} x={((e.start - 480) / 840) * 280} y={i * 4} width={((e.end - e.start) / 840) * 280} height="3" fill={STRAND[e.strand].hex} />
      ))}
    </svg>
  );
}

/** One mark for every dish on Food Street. */
function DishMarks() {
  return (
    <div className="flex max-w-[17.5rem] flex-wrap gap-[5px]" aria-hidden="true">
      {STALLS.flatMap((s) => s.menu.map((d) => <VegMark key={s.id + d.name} veg={d.veg} className="size-[0.95rem]" />))}
    </div>
  );
}

function MiniMap() {
  return (
    <svg viewBox="-275 -390 775 790" className="h-24 md:h-28" aria-hidden="true">
      <polygon points={points(boundary)} fill="var(--color-mist)" />
      {buildings.map((b, i) => (
        <polygon key={i} points={points(b.pts)} fill="var(--color-ink)" />
      ))}
      {grounds.map((g) => (
        <polygon key={g.key} points={points(g.pts)} fill={STRAND[PLACE[g.key as PlaceId].strand ?? "sport"].hex} />
      ))}
    </svg>
  );
}

function MiniPlan() {
  const m = mix(parsePlan(buildPlan({ likes: ["dance", "music", "food", "fiesta"], pace: "easy", veg: false })));
  const total = m.reduce((a, b) => a + b, 0);
  return (
    <div className="flex h-12 w-full max-w-[17.5rem] gap-1 [--sw:6px] md:h-14" aria-hidden="true">
      {STRANDS.map((s, i) => (
        <span key={s.id} className="glyph-box min-w-[17px] basis-0" style={{ color: s.hex, flexGrow: 0.2 + (m[i] / total) * 7 }}>
          <Glyph ch={s.letter} />
        </span>
      ))}
    </div>
  );
}

function Feature({ id, name, children, figure }: { id: string; name: string; children: ReactNode; figure: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const centred = useInView(ref, { margin: "-42% 0px -42% 0px" });
  const { goTo } = useFestival();
  return (
    <li ref={ref} className="border-t border-line first:border-t-0 md:first:border-t">
      <a
        href={`#${id}`}
        onClick={(e) => {
          e.preventDefault();
          goTo(id);
        }}
        className="group grid gap-x-10 gap-y-3 py-6 md:grid-cols-[minmax(0,1fr)_17.5rem] md:items-center md:py-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_17.5rem]"
      >
        <span
          className={cn(
            "text-[clamp(2.75rem,5.7vw,6.25rem)] leading-[0.95] font-semibold tracking-[-0.03em] transition-[font-stretch] duration-700 ease-widen group-hover:font-stretch-125%",
            centred ? "font-stretch-125%" : "font-stretch-75%",
          )}
        >
          {name}
        </span>
        <span className="max-w-[26rem] text-lg leading-snug text-mute">{children}</span>
        <span className="block pt-1 md:col-start-2 md:row-span-2 md:row-start-1 md:pt-0 lg:col-start-3 lg:row-span-1">{figure}</span>
      </a>
    </li>
  );
}

export function Features() {
  return (
    <section aria-labelledby="features-title" className="px-4 pt-20 pb-20 md:px-8 md:pt-32 md:pb-28">
      <div className="mb-8 grid gap-x-10 gap-y-4 md:mb-14 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1.6fr)] md:items-end">
        <h2 id="features-title" className="max-w-[12em] text-[clamp(2rem,3.4vw,3.4rem)] leading-[1.03] font-semibold tracking-[-0.025em] font-stretch-110%">
          One page for all three days
        </h2>
        <p className="max-w-[34rem] text-lg leading-snug text-mute">
          There is no app to download and no login. Open this on your phone, tap what you like, and your plan is still here when you walk through the gate.
        </p>
      </div>
      <ul>
        <Feature id="events" name="Discover" figure={<MiniTimetable />}>
          {EVENTS.length} events in one timetable. Filter by day or by mood and see straight away what overlaps.
        </Feature>
        <Feature id="food" name="Eat" figure={<DishMarks />}>
          {STALLS.length} stalls and {DISH_COUNT} dishes with prices, so you can decide before you join a queue.
        </Feature>
        <Feature id="map" name="Navigate" figure={<MiniMap />}>
          The real campus, drawn to scale, with walking time between any two places on it.
        </Feature>
        <Feature id="plan" name="Plan" figure={<MiniPlan />}>
          Say what you like and get three days that fit together, with lunch included and clashes flagged.
        </Feature>
        <Feature
          id="stories"
          name="Post"
          figure={
            <span className="flex gap-2" aria-hidden="true">
              {(["art", "food", "music"] as const).map((id, i) => (
                <span key={id} className="relative block h-24 w-[4.5rem] overflow-hidden rounded-[3px]" style={{ background: STRAND[id].hex }}>
                  <span className="absolute inset-x-0 top-3 opacity-30 [--sw:9px]">
                    <Glyph ch={STRAND[id].letter} />
                  </span>
                  <span className="absolute inset-x-2 bottom-2 block h-1 rounded-full bg-white/70" style={{ width: `${45 + i * 18}%` }} />
                </span>
              ))}
            </span>
          }
        >
          Add a photo and a line from where you are standing. It stays for a day and then fades away.
        </Feature>
        <Feature
          id="ask"
          name="Ask"
          figure={<span className="inline-block bg-ink px-4 py-3 leading-snug font-medium text-white">Where’s the coffee, and how far is it from the kabaddi?</span>}
        >
          Rangu, the festival assistant, answers from the timetable, the menus and the map.
        </Feature>
      </ul>
    </section>
  );
}
