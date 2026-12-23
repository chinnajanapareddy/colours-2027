import { MapPinIcon, WarningIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { EVENT, type FestEvent } from "@/data/events";
import { STRAND, tint } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { clashesWith, parseToken, tokenFor } from "@/lib/planner";
import { walk } from "@/lib/route";
import { dayName, span } from "@/lib/time";
import { OFFICIAL } from "@/data/content";
import { Button, placeLine, Sheet } from "./ui";

export function EventSheet() {
  const { eventId, openEvent, hasEvent, toggleEvent, items, showOnMap } = useFestival();
  // Keep the last event mounted so the sheet does not empty while it slides away.
  const [event, setEvent] = useState<FestEvent | null>(null);
  useEffect(() => {
    if (eventId) setEvent(EVENT[eventId]);
  }, [eventId]);

  if (!event) return <Sheet open={false} onClose={() => openEvent(null)} label="Event details" children={null} />;

  const strand = STRAND[event.strand];
  const mine = hasEvent(event.id);
  const item = parseToken(tokenFor(event, items));
  const clash = !mine && item ? clashesWith(item, items)[0] : undefined;
  const facts: [string, string][] = [
    ["When", `${dayName(event.day)} ${event.day + 6} January, ${span(event.start, event.end)}`],
    ["Where", placeLine(event)],
    [event.kind === "Competition" ? "Compete" : "Who", event.format],
    ["From the gate", `${walk("gate", event.place).minutes} min walk`],
  ];

  return (
    <Sheet open={!!eventId} onClose={() => openEvent(null)} label={event.title}>
      <div style={tint(event.strand)}>
        <div className="relative flex h-60 items-end overflow-hidden bg-(--c) p-5 text-(--on) md:h-80 md:p-7">
          <img src={strand.photo} alt="" className="absolute inset-y-0 right-0 h-full w-4/5 object-cover [mask-image:linear-gradient(to_right,transparent,black_45%)]" style={{ objectPosition: strand.focus }} />
          <div className="absolute inset-0 bg-linear-to-t from-(--c)/85 to-transparent to-60%" />
          <h3 className="relative max-w-[8em] text-4xl leading-[1] font-semibold tracking-[-0.02em] font-stretch-115% md:text-5xl">{event.title}</h3>
        </div>
        <div className="p-5 pb-8 md:p-7">
          <p className="text-xl leading-snug">{event.blurb}</p>
          <dl className="mt-6">
            {facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8rem_1fr] gap-3 border-t border-line py-3">
                <dt className="text-mute">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {clash && (
            <p className="mt-2 flex gap-2.5 bg-mist p-3.5 leading-snug">
              <WarningIcon size={20} weight="fill" className="mt-0.5 shrink-0 text-music" />
              This overlaps {clash.title} in your plan, {span(clash.start, clash.end)}.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => toggleEvent(event.id)} look={mine ? "line" : "ink"} className="flex-1">
              {mine ? "Remove from plan" : "Add to plan"}
            </Button>
            <Button look="line" onClick={() => showOnMap(event.place)} className="flex-1">
              <MapPinIcon size={18} weight="bold" />
              Show on map
            </Button>
          </div>
          {event.kind === "Competition" && (
            <p className="mt-6 leading-snug text-mute">
              Want to take part? Sign up on the{" "}
              <a href={OFFICIAL} target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-4">
                official portal
              </a>{" "}
              and reach the venue 30 minutes early with your college ID.
            </p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
