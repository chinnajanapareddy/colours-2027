import { Link } from "@/lib/router";
import { planStore } from "@/lib/plan";
import type { AgentCard } from "@/services/agents";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/toast";

export function ResponseCards({ cards }: { cards: AgentCard[] }) {
  if (!cards.length) return null;

  return (
    <div className="mt-3 grid gap-2.5">
      {cards.map((card) => {
        if (card.type === "event") {
          return (
            <article key={`event-${card.id}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm">
              <div className="flex items-start gap-3">
                {card.image && <img src={card.image} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">{card.section}</p>
                  <h3 className="mt-0.5 font-display text-base font-bold leading-tight text-[var(--text)]">{card.title}</h3>
                  {card.description && <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{card.description}</p>}
                </div>
              </div>
              <dl className="mt-3 grid gap-1.5 text-xs text-[var(--text)]">
                <Info label="When" value={card.timingConfirmed ? `${card.date} · ${card.startTime}–${card.endTime}` : card.date ? `${card.date} · Time not confirmed` : "Date and time not published"} />
                <Info label="Venue" value={card.venue || "Not published"} />
                <Info label="Fee" value={card.feeInfo || "Not published"} />
                <Info label="Registration deadline" value={card.registrationDeadline || "Not published"} />
                <Info label="Eligibility" value={card.eligibility || "Not published"} />
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                <MapLink locationId={card.mapLocationId} unavailable="This venue is not linked to a verified map location." />
                {card.timingConfirmed && card.date && card.startTime && card.endTime && (
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-xs font-bold text-[var(--text)]"
                    onClick={() => {
                      const result = planStore.addEvent({
                        eventId: card.id,
                        title: card.title,
                        date: card.date!,
                        startTime: card.startTime!,
                        endTime: card.endTime!,
                        venue: card.venue,
                        feeInfo: card.feeInfo,
                        registrationDeadline: card.registrationDeadline,
                        mapLocationId: card.mapLocationId,
                      });
                      if (result === "added") toast(`${card.title} added to your plan`);
                      else if (result === "wrong-date") toast(`Set your plan date to ${card.date} first`);
                      else if (result === "conflict") toast("This event overlaps with a stop already in your plan");
                      else if (result === "outside-window") toast("This event is outside your planned arrival and departure times");
                      else toast("The published event time is invalid");
                    }}
                  >
                    <Icon name="plus" size={13} /> Add to plan
                  </button>
                )}
              </div>
            </article>
          );
        }

        if (card.type === "food") {
          return (
            <article key={`food-${card.id}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
                {card.category || "Festival food"}{card.diet ? ` · ${card.diet}` : ""}
              </p>
              <h3 className="mt-0.5 font-display text-base font-bold text-[var(--text)]">{card.dishName}</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {card.stallName} · Stall #{card.stallNumber}
              </p>
              <p className="mt-2 font-bold text-[var(--primary)]">₹{card.price.toLocaleString("en-IN")}</p>
              {card.offer && <p className="mt-1 text-xs font-semibold text-[var(--orange)]">{card.offer.title} · ₹{card.offer.price.toLocaleString("en-IN")}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={`/stalls/${encodeURIComponent(card.stallId)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 text-xs font-bold text-[var(--text)]">
                  <Icon name="store" size={13} /> View stall
                </Link>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-white"
                  onClick={() => {
                    planStore.addItem({
                      activity: "Food stop",
                      stallId: card.stallId,
                      dishName: card.dishName,
                      costPerPerson: card.price,
                      durationMin: 30,
                    });
                    toast(`${card.dishName} added to your plan`);
                  }}
                >
                  <Icon name="plus" size={13} /> Add to plan
                </button>
              </div>
              {card.mapUnavailableReason && <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">{card.mapUnavailableReason}</p>}
            </article>
          );
        }

        return (
          <article key={`location-${card.id}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">Location</p>
            <h3 className="mt-0.5 font-display text-base font-bold text-[var(--text)]">{card.name}</h3>
            {card.description && <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">{card.description}</p>}
            <MapLink locationId={card.mapLocationId} unavailable={card.mapUnavailableReason || "This location is not linked to a verified map location."} />
          </article>
        );
      })}
    </div>
  );
}

function MapLink({ locationId, unavailable }: { locationId?: string; unavailable: string }) {
  return locationId ? (
    <Link to={`/map?location=${encodeURIComponent(locationId)}`} className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-white">
      <Icon name="map" size={13} /> View on map
    </Link>
  ) : (
    <p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">{unavailable}</p>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><dt className="inline font-bold">{label}: </dt><dd className="inline">{value}</dd></div>;
}
