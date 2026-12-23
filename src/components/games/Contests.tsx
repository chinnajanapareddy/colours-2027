import { CheckIcon, PlusIcon, UsersIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { EVENTS, type FestEvent } from "@/data/events";
import { PLACE } from "@/data/places";
import { STRAND, tint, type StrandId } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { clock, DAYS, dayName } from "@/lib/time";
import { cn } from "@/utils/cn";
import { Sheet, Swatch } from "../ui";

interface Entry {
  id: string;
  event: string;
  eventTitle: string;
  name: string;
  college: string;
  solo: boolean;
  members: string[];
  at: number;
}

const KEY = "colours27.contests";

function read(): Entry[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as Entry[]) : [];
  } catch {
    return [];
  }
}

const SAVE = (list: Entry[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* entries simply last for this visit */
  }
};

function ContestSheet({ event, onClose, onEntered }: { event: FestEvent | null; onClose: () => void; onEntered: (e: Entry) => void }) {
  const { say } = useFestival();
  const [name, setName] = useState("");
  const [college, setCollege] = useState("");
  const [solo, setSolo] = useState(true);
  const [members, setMembers] = useState(["", ""]);
  if (!event) return <Sheet open={false} onClose={onClose} label="Enter a contest" children={null} />;
  const strand = STRAND[event.strand];

  const submit = () => {
    if (!name.trim()) return say("Your name is missing.");
    if (!solo && members.every((m) => !m.trim())) return say("Add at least one teammate.");
    const entry: Entry = {
      id: `c-${Date.now()}`,
      event: event.id,
      eventTitle: event.title,
      name: name.trim(),
      college: college.trim(),
      solo,
      members: solo ? [] : members.map((m) => m.trim()).filter(Boolean),
      at: Date.now(),
    };
    const list = [entry, ...read()];
    SAVE(list);
    onEntered(entry);
    setMembers(["", ""]);
    onClose();
    say(`Entered for ${event.title}. Report at ${PLACE[event.place].name} 30 minutes early.`);
  };

  return (
    <Sheet open={!!event} onClose={onClose} label={`Enter ${event.title}`}>
      <div className="h-28 bg-(--c) p-5 text-(--on)" style={tint(event.strand)}>
        <p className="text-[0.9375rem] font-semibold uppercase tracking-[0.14em]">{strand.name} · {dayName(event.day)}</p>
        <h3 className="mt-2 text-3xl leading-tight font-semibold">{event.title}</h3>
        <p className="text-(--on)">{clock(event.start)}, {PLACE[event.place].name}</p>
      </div>
      <div className="p-5 pb-8 md:p-7">
        <p className="leading-snug text-mute">This holds your entry on this page. To make it official, sign up on the portal and reach the venue 30 minutes early with your college ID.</p>

        <label className="mt-5 block">
          <span className="text-[0.9375rem] font-semibold">Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Sravani K" className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink" />
        </label>
        <label className="mt-3 block">
          <span className="text-[0.9375rem] font-semibold">College</span>
          <input value={college} onChange={(e) => setCollege(e.target.value)} maxLength={50} placeholder="Aditya University" className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink" />
        </label>

        <div role="group" aria-label="Solo or squad" className="mt-4 flex rounded-[3px] bg-mist p-1">
          {(["solo", "squad"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={solo === (k === "solo")}
              onClick={() => setSolo(k === "solo")}
              className={cn("h-10 flex-1 rounded-[2px] font-semibold capitalize transition-colors", solo === (k === "solo") ? "bg-white" : "text-mute hover:text-ink")}
            >
              {k}
            </button>
          ))}
        </div>

        {!solo && (
          <fieldset className="mt-3">
            <legend className="text-[0.9375rem] font-semibold">Teammates</legend>
            {members.map((m, i) => (
              <input
                key={i}
                value={m}
                onChange={(e) => setMembers((ms) => ms.map((x, j) => (j === i ? e.target.value : x)))}
                maxLength={30}
                placeholder={`Teammate ${i + 1}`}
                className="mt-2 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink"
              />
            ))}
            {members.length < 9 && (
              <button type="button" onClick={() => setMembers((ms) => [...ms, ""])} className="mt-2 flex h-11 items-center gap-2 px-1 font-semibold underline-offset-4 hover:underline">
                <PlusIcon size={16} weight="bold" />
                Add teammate
              </button>
            )}
          </fieldset>
        )}

        <button type="button" onClick={submit} className="mt-6 h-12 w-full rounded-[3px] bg-ink px-5 font-semibold text-white hover:bg-soot">
          Hold my entry
        </button>
      </div>
    </Sheet>
  );
}

const COMPETE = EVENTS.filter((e) => e.kind === "Competition").sort((a, b) => a.day - b.day || a.start - b.start);

export function Contests() {
  const [strand, setStrand] = useState<StrandId | "all">("all");
  const [event, setEvent] = useState<FestEvent | null>(null);
  const [entries, setEntries] = useState<Entry[]>(read);
  const list = useMemo(() => COMPETE.filter((e) => strand === "all" || e.strand === strand), [strand]);
  const mine = new Set(entries.map((e) => e.event));

  return (
    <section id="contests" aria-labelledby="contests-title" className="px-4 py-16 md:px-8 md:py-24">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 md:mb-10">
        <div>
          <h2 id="contests-title" className="text-[clamp(2rem,8vw,4.5rem)] leading-[1] font-semibold tracking-[-0.03em] font-stretch-115%">
            Contest desk
          </h2>
          <p className="mt-4 max-w-[36rem] text-lg leading-snug text-mute md:text-xl">
            Forty-one competitions, one entry each. Hold your spot here, then sign up on the official portal and reach the venue half an hour early.
          </p>
        </div>
        <p className="text-[0.9375rem] font-semibold uppercase tracking-[0.14em] text-mute">{entries.length} {entries.length === 1 ? "entry" : "entries"} on this phone</p>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Filter contests">
        <button type="button" aria-pressed={strand === "all"} onClick={() => setStrand("all")} className={cn("h-11 shrink-0 rounded-[3px] px-4 font-semibold", strand === "all" ? "bg-ink text-white" : "bg-mist hover:bg-line")}>
          All {COMPETE.length}
        </button>
        {(["dance", "sport", "art", "stage"] as StrandId[]).map((s) => {
          const n = COMPETE.filter((e) => e.strand === s).length;
          const on = strand === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => setStrand(on ? "all" : s)}
              className={cn("flex h-11 shrink-0 items-center gap-2 rounded-[3px] px-4 font-semibold transition-colors", on ? "bg-(--c) text-(--on)" : "bg-mist hover:bg-line")}
              style={tint(s)}
            >
              {!on && <Swatch strand={s} />}
              {STRAND[s].name} {n}
            </button>
          );
        })}
      </div>

      <ul className="mt-6 grid gap-x-10 md:grid-cols-2 lg:grid-cols-3">
        {list.map((e) => (
          <li key={e.id} className="border-t border-line py-3">
            <div className="flex items-start gap-3">
              <button type="button" onClick={() => setEvent(e)} className="group flex min-w-0 flex-1 gap-3 text-left">
                <span className="w-[5.6rem] shrink-0 pt-px leading-tight font-semibold font-stretch-80%">
                  {DAYS[e.day - 1].short}
                  <br />
                  {clock(e.start)}
                </span>
                <Swatch strand={e.strand} className="mt-[0.42rem]" />
                <span className="min-w-0">
                  <span className="block leading-snug font-semibold decoration-2 underline-offset-4 group-hover:underline">{e.title}</span>
                  <span className="block text-[0.9375rem] leading-snug text-mute">
                    {PLACE[e.place].name} · {e.format}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setEvent(e)}
                disabled={mine.has(e.id)}
                className={cn("grid size-11 shrink-0 place-items-center rounded-[3px] border transition-colors", mine.has(e.id) ? "border-transparent bg-sport text-white" : "border-line hover:border-ink")}
                aria-label={mine.has(e.id) ? `Entered for ${e.title}` : `Enter ${e.title}`}
              >
                {mine.has(e.id) ? <CheckIcon size={18} weight="bold" /> : <PlusIcon size={18} weight="bold" />}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {entries.length > 0 && (
        <div className="mt-12 border-t-2 border-ink pt-6">
          <h3 className="text-2xl leading-tight font-semibold">Held on this phone</h3>
          <ul className="mt-4 grid gap-x-10 md:grid-cols-2 lg:grid-cols-3">
            {entries.map((e) => (
              <li key={e.id} className="flex items-start gap-3 border-t border-line py-3">
                <UsersIcon size={18} weight="bold" className="mt-1 shrink-0 text-mute" />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="font-semibold">{e.eventTitle}</span>
                  <span className="block text-[0.9375rem] text-mute">
                    {e.name}{e.college ? `, ${e.college}` : ""} · {e.solo ? "Solo" : `Squad of ${e.members.length + 1}`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = entries.filter((x) => x.id !== e.id);
                    SAVE(next);
                    setEntries(next);
                  }}
                  className="shrink-0 text-[0.9375rem] font-semibold underline underline-offset-4 hover:text-mute"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ContestSheet event={event} onClose={() => setEvent(null)} onEntered={(e) => setEntries((list) => [e, ...list])} />
    </section>
  );
}
