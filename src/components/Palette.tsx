import { ArrowUpRightIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { EVENTS } from "@/data/events";
import { PLACES } from "@/data/places";
import { STALLS } from "@/data/stalls";
import { STRANDS } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { dayName } from "@/lib/time";
import { cn } from "@/utils/cn";

interface Hit {
  label: string;
  hint: string;
  go: () => void;
}

/** ⌘K: find any section, event, dish, stall or place. */
export function Palette() {
  const { palette, setPalette, goTo, goView, openEvent, showOnMap } = useFestival();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const hits = useMemo<Hit[]>(() => {
    const q = query.trim().toLowerCase();
    const want = (words: string) => !q || words.toLowerCase().includes(q);
    const out: Hit[] = [];
    const push = (label: string, hint: string, go: () => void) => out.push({ label, hint, go });

    const views: [string, string][] = [
      ["Home", "The masthead and the seven colours"],
      ["Events", "The full timetable"],
      ["Food", "Menus and prices"],
      ["Map", "Campus and walking times"],
      ["Plan", "Your three days"],
      ["Ask", "Rangu, the assistant"],
      ["Stories", "Posted now, by students"],
      ["Games", "Play and enter contests"],
      ["Passes", "One day, three days, crews"],
      ["Getting here", "Trains, roads and airports"],
    ];
    views.forEach(([v, hint]) => want(v) && push(v, hint, () => goView(v.toLowerCase().replace("getting here", "visit"))));
    EVENTS.filter((e) => want(e.title + e.strand + dayName(e.day))).slice(0, 7).forEach((e) => push(e.title, `${dayName(e.day)}, ${e.strand}`, () => openEvent(e.id)));
    STALLS.filter((s) => want(s.name + s.line)).slice(0, 4).forEach((s) => push(s.name, `Stall ${s.number}, ${s.line}`, () => goTo("food")));
    PLACES.filter((p) => p.kind !== "service" && want(p.name)).slice(0, 4).forEach((p) => push(p.name, p.where, () => showOnMap(p.id)));
    STRANDS.filter((s) => want(s.name)).slice(0, 3).forEach((s) => push(`${s.name} strand`, s.line, () => goView("home")));
    return out.slice(0, 12);
  }, [query, goTo, goView, openEvent, showOnMap]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (palette && !d.open) {
      setQuery("");
      setActive(0);
      d.showModal();
      setTimeout(() => input.current?.focus(), 60);
    }
    if (!palette && d.open) d.close();
  }, [palette]);

  return (
    <dialog
      ref={ref}
      aria-label="Find anything"
      onClose={() => setPalette(false)}
      onClick={(e) => e.target === e.currentTarget && setPalette(false)}
      data-lenis-prevent
      className="sheet fixed inset-x-0 top-0 bottom-auto m-0 w-full max-w-none border-0 bg-white p-0 md:inset-x-auto md:top-16 md:left-1/2 md:w-[34rem] md:-translate-x-1/2"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <MagnifyingGlassIcon size={19} weight="bold" className="shrink-0 text-mute" />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(hits.length - 1, a + 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            }
            if (e.key === "Enter" && hits[active]) hits[active].go();
          }}
          placeholder="Events, dishes, stalls, places"
          className="h-14 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-mute"
        />
        <button type="button" onClick={() => setPalette(false)} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-[3px] hover:bg-mist">
          <XIcon size={18} weight="bold" />
        </button>
      </div>
      <ul role="listbox" aria-label="Results" className="max-h-[60dvh] overflow-y-auto overscroll-contain">
        {hits.map((h, i) => (
          <li key={h.label} role="option" aria-selected={i === active}>
            <button
              type="button"
              onClick={h.go}
              onMouseEnter={() => setActive(i)}
              className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors", i === active && "bg-mist")}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{h.label}</span>
                <span className="block truncate text-[0.9375rem] text-mute">{h.hint}</span>
              </span>
              <ArrowUpRightIcon size={16} weight="bold" className={cn("shrink-0", i === active ? "text-ink" : "text-line")} />
            </button>
          </li>
        ))}
        {hits.length === 0 && <li className="px-4 py-6 text-mute">Nothing by that name.</li>}
      </ul>
      <p className="border-t border-line px-4 py-2 text-[0.9375rem] text-mute">
        ↑↓ to move, Enter to open
      </p>
    </dialog>
  );
}
