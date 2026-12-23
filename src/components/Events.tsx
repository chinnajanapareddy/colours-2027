import { CheckIcon, ListIcon, MagnifyingGlassIcon, RowsIcon } from "@phosphor-icons/react";
import { Fragment, useMemo, useState } from "react";
import { EVENTS, type FestEvent } from "@/data/events";
import { PLACE, PLACES } from "@/data/places";
import { STRANDS, tint, type StrandId } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { clock, DAYS, festivalNow, span, type Day } from "@/lib/time";
import { cn } from "@/utils/cn";
import { EventRow, Swatch, Title } from "./ui";

const OPEN = 8 * 60;
const SHUT = 22 * 60;
const HOURS = Array.from({ length: 15 }, (_, i) => 8 + i);
const pct = (min: number) => ((min - OPEN) / (SHUT - OPEN)) * 100;

export function DayTabs({ day, onChange, note }: { day: Day; onChange: (d: Day) => void; note?: (d: Day) => string }) {
  return (
    <div role="group" aria-label="Festival day" className="flex gap-1.5">
      {DAYS.map((d) => {
        const on = d.n === day;
        return (
          <button
            key={d.n}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(d.n)}
            className={cn(
              "min-w-0 basis-0 overflow-hidden rounded-[3px] px-3 py-3 text-left whitespace-nowrap transition-[flex-grow,background-color,color] duration-700 ease-widen md:px-5 md:py-4",
              on ? "bg-ink text-white" : "bg-mist text-ink hover:bg-line",
            )}
            style={{ flexGrow: on ? 2.5 : 1 }}
          >
            <span
              className="block text-[clamp(1.6rem,3.6vw,3.1rem)] leading-none font-semibold tracking-[-0.02em] transition-[font-stretch] duration-700 ease-widen"
              style={{ fontStretch: on ? "122%" : "78%" }}
            >
              {on ? d.long : d.short}
            </span>
            <span className={cn("mt-1.5 block text-[0.9375rem] leading-tight", on ? "text-white/75" : "text-mute")}>
              {d.date} Jan{note && on ? `, ${note(d.n)}` : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Puts overlapping events at the same venue on separate lanes. */
function lanes(events: FestEvent[]) {
  const ends: number[] = [];
  return events.map((e) => {
    let lane = ends.findIndex((end) => end <= e.start);
    if (lane < 0) lane = ends.push(OPEN) - 1;
    const room = e.start - ends[lane];
    ends[lane] = e.end;
    // A bar under 80 minutes is too narrow for its name; put it to the left if that is free.
    return { e, lane, beside: e.end - e.start < 80 && room >= 110 };
  });
}

function Timetable({ day, events, lit }: { day: Day; events: FestEvent[]; lit: (e: FestEvent) => boolean }) {
  const { openEvent, hasEvent } = useFestival();
  const now = festivalNow();
  const nowAt = now.phase === "during" && now.day === day && now.minutes > OPEN && now.minutes < SHUT ? pct(now.minutes) : null;
  const rows = PLACES.map((p) => ({ place: p, laid: lanes(events.filter((e) => e.place === p.id).sort((a, b) => a.start - b.start)) })).filter(
    (r) => r.laid.length,
  );

  return (
    <div className="grid grid-cols-[9.5rem_minmax(0,1fr)]">
      <div />
      <div className="relative h-8" aria-hidden="true">
        {HOURS.map((h, i) => (
          <span
            key={h}
            className={cn(
              "absolute top-0 text-[0.9375rem] font-medium whitespace-nowrap text-mute font-stretch-80%",
              i === 0 ? "" : i === HOURS.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
            )}
            style={{ left: `${(i / 14) * 100}%` }}
          >
            {clock(h * 60)}
          </span>
        ))}
      </div>
      {rows.map(({ place, laid }) => {
        const depth = Math.max(...laid.map((l) => l.lane)) + 1;
        return (
          <div key={place.id} className="contents">
            <p className="border-t border-line py-2.5 pr-3 leading-tight font-semibold font-stretch-90%">{place.name}</p>
            <div
              className="relative border-t border-line"
              style={{
                height: depth * 44 + 8,
                backgroundImage: "linear-gradient(to right, var(--color-mist) 1px, transparent 1px)",
                backgroundSize: `${100 / 14}% 100%`,
              }}
            >
              {laid.map(({ e, lane, beside }) => {
                const on = lit(e);
                const brief = e.end - e.start < 80;
                return (
                  <Fragment key={e.id}>
                    {beside && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute flex h-10 items-center gap-1.5 pr-2 font-semibold whitespace-nowrap font-stretch-80%",
                          on ? "text-ink" : "text-faint",
                        )}
                        style={{ right: `${100 - pct(e.start)}%`, top: 6 + lane * 44 }}
                      >
                        {e.title}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openEvent(e.id)}
                      aria-label={`${e.title}, ${span(e.start, e.end)}, ${PLACE[e.place].name}${hasEvent(e.id) ? ", in your plan" : ""}`}
                      title={`${e.title}, ${span(e.start, e.end)}`}
                      className={cn(
                        "animate-stretch-in absolute flex h-10 items-center gap-1.5 overflow-hidden text-left font-semibold transition-[filter,background-color,color] duration-300 hover:brightness-110",
                        brief ? "px-1.5 text-[0.84375rem] leading-[1.05] font-stretch-75%" : "px-2.5 whitespace-nowrap font-stretch-80%",
                        on ? "bg-(--c) text-(--on)" : "bg-mist text-faint",
                      )}
                      style={{
                        ...tint(e.strand),
                        left: `${pct(e.start)}%`,
                        width: `calc(${pct(e.end) - pct(e.start)}% - 3px)`,
                        top: 6 + lane * 44,
                        animationDelay: `${((e.start - OPEN) / 60) * 28}ms`,
                      }}
                    >
                      {hasEvent(e.id) && <CheckIcon size={brief ? 13 : 16} weight="bold" className="shrink-0" />}
                      {!beside && <span className={brief ? "line-clamp-2" : "truncate"}>{e.title}</span>}
                    </button>
                  </Fragment>
                );
              })}
              {nowAt !== null && <span className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${nowAt}%` }} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const PARTS = [
  { name: "Morning", from: 0, to: 12 * 60 },
  { name: "Afternoon", from: 12 * 60, to: 17 * 60 },
  { name: "Evening", from: 17 * 60, to: 24 * 60 },
];

export function Events() {
  const { strands, setStrands } = useFestival();
  const [day, setDay] = useState<Day>(1);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");

  const q = query.trim().toLowerCase();
  const lit = (e: FestEvent) =>
    (strands.length === 0 || strands.includes(e.strand)) && (!q || `${e.title} ${e.strand} ${PLACE[e.place].name} ${e.blurb}`.toLowerCase().includes(q));

  const today = useMemo(() => EVENTS.filter((e) => e.day === day).sort((a, b) => a.start - b.start), [day]);
  const shown = today.filter(lit);
  const elsewhere = shown.length ? [] : DAYS.filter((d) => d.n !== day && EVENTS.some((e) => e.day === d.n && lit(e)));

  const toggle = (id: StrandId) => setStrands(strands.includes(id) ? strands.filter((s) => s !== id) : [...strands, id]);

  return (
    <section id="events" aria-labelledby="events-title" className="px-4 py-16 md:px-8 md:py-24">
      <div className="mb-6 md:mb-10">
        <Title>
          <span id="events-title">What’s on</span>
        </Title>
      </div>

      <DayTabs day={day} onChange={setDay} note={(d) => `${EVENTS.filter((e) => e.day === d && lit(e)).length} events`} />

      <div className="mt-4 flex flex-col gap-3 md:mt-5 xl:flex-row xl:items-center xl:justify-between">
        <div role="group" aria-label="Filter by type" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <button
            type="button"
            aria-pressed={strands.length === 0}
            onClick={() => setStrands([])}
            className={cn(
              "h-11 shrink-0 rounded-[3px] px-3.5 font-semibold transition-colors",
              strands.length === 0 ? "bg-ink text-white" : "bg-mist hover:bg-line",
            )}
          >
            All
          </button>
          {STRANDS.map((s) => {
            const on = strands.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(s.id)}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-[3px] px-3.5 font-semibold transition-colors",
                  on ? "bg-(--c) text-(--on)" : "bg-mist hover:bg-line",
                )}
                style={tint(s.id)}
              >
                {!on && <Swatch strand={s.id} />}
                {s.name}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5">
          <label className="flex h-11 flex-1 items-center gap-2 rounded-[3px] border border-line px-3 focus-within:border-ink xl:w-60 xl:flex-none">
            <MagnifyingGlassIcon size={18} weight="bold" className="shrink-0 text-mute" />
            <span className="sr-only">Search events</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events"
              className="w-full bg-transparent outline-none placeholder:text-mute"
            />
          </label>
          <div role="group" aria-label="View" className="hidden rounded-[3px] bg-mist p-1 lg:flex">
            {(["grid", "list"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                aria-label={v === "grid" ? "Timetable view" : "List view"}
                onClick={() => setView(v)}
                className={cn("grid h-9 w-10 place-items-center rounded-[2px] transition-colors", view === v ? "bg-white" : "text-mute hover:text-ink")}
              >
                {v === "grid" ? <RowsIcon size={18} weight="bold" /> : <ListIcon size={18} weight="bold" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-lg">
          Nothing matches on this day.{" "}
          {elsewhere.length > 0 ? (
            <>
              Try{" "}
              {elsewhere.map((d, i) => (
                <span key={d.n}>
                  {i > 0 && " or "}
                  <button type="button" onClick={() => setDay(d.n)} className="font-semibold underline underline-offset-4">
                    {d.long}
                  </button>
                </span>
              ))}
              .
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStrands([]);
              }}
              className="font-semibold underline underline-offset-4"
            >
              Clear the filters
            </button>
          )}
        </p>
      ) : (
        <>
          <div className={cn("mt-8 hidden", view === "grid" && "lg:block")} key={`grid-${day}`}>
            <Timetable day={day} events={today} lit={lit} />
          </div>
          <div className={cn("mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:mt-10 lg:grid-cols-3", view === "grid" && "lg:hidden")}>
            {PARTS.map((p) => {
              const list = shown.filter((e) => e.start >= p.from && e.start < p.to);
              if (!list.length) return null;
              return (
                <div key={p.name}>
                  <h3 className="border-b-2 border-ink pb-2 text-xl font-semibold">{p.name}</h3>
                  <ul className="divide-y divide-line">
                    {list.map((e) => (
                      <li key={e.id}>
                        <EventRow event={e} />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
