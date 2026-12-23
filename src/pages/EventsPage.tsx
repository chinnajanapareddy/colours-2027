import { ArrowLeftIcon, CalendarBlankIcon, MagnifyingGlassIcon, MapPinIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { BackendGapNotice, EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { useApp } from "@/lib/appContext";
import { Link, useLocation } from "@/lib/router";
import { getEvents } from "@/services/api/events";
import type { EventRecord } from "@/services/api/types";
import { cn } from "@/utils/cn";

export function EventsPage() {
  const { query } = useLocation();
  const { addDraftItem } = useApp();
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [source, setSource] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [section, setSection] = useState<string>(query.get("section") || "all");
  const [dateFilter, setDateFilter] = useState<string>("all");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getEvents();
      setEvents(res.events);
      setSource(res.source);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const dates = useMemo(() => Array.from(new Set(events.map((e) => e.dayIso).filter(Boolean))).sort(), [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((e) => section === "all" || e.section === section)
      .filter((e) => dateFilter === "all" || e.dayIso === dateFilter)
      .filter((e) => !q || `${e.title} ${e.description ?? ""} ${e.subGroup ?? ""} ${e.venue}`.toLowerCase().includes(q));
  }, [events, section, dateFilter, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
      <header className="border-b border-line pb-8">
        <p className="text-xs font-bold uppercase tracking-widest text-stage">Central Events Feed {source ? `· ${source}` : ""}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-6xl">Festival Events</h1>
        <p className="mt-3 max-w-2xl text-mute">
          Sports, Culturals, and Creo competitions synced from Aditya University’s Central Events API. All schedules and deadlines are shown in Asia/Kolkata (IST).
        </p>
      </header>

      <div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto]">
        <label className="relative block">
          <span className="sr-only">Search events</span>
          <MagnifyingGlassIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, categories, or venues…"
            className="h-12 w-full rounded-[3px] border border-line bg-white pl-10 pr-4 text-sm outline-none focus:border-ink"
          />
        </label>
        <select
          aria-label="Filter by date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-12 rounded-[3px] border border-line bg-white px-4 text-sm outline-none focus:border-ink"
        >
          <option value="all">All dates</option>
          {dates.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(["all", "sports", "culturals", "creo"] as const).map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => setSection(sec)}
            className={cn(
              "h-11 rounded-[3px] border px-4 text-sm font-semibold capitalize transition-colors",
              section === sec ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink",
            )}
          >
            {sec === "all" ? "All events" : sec}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {loading && <LoadingBlock label="Fetching published events from /api/events…" />}
        {error && <ErrorBlock message={error} onRetry={load} />}
        {!loading && !error && filtered.length === 0 && (
          <EmptyBlock
            title="No matching events"
            body="Try clearing your search or selecting another category or date."
            action={
              <button type="button" onClick={() => { setSearch(""); setSection("all"); setDateFilter("all"); }} className="h-11 rounded-[3px] bg-ink px-4 text-sm font-semibold text-white">
                Reset filters
              </button>
            }
          />
        )}
        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((ev) => (
              <article key={ev.id} className="flex flex-col overflow-hidden rounded-[4px] border border-line bg-white">
                {ev.image && <img src={ev.image} alt={ev.title} loading="lazy" className="aspect-video w-full object-cover" />}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider">
                    <span className="text-stage">{ev.subGroup || ev.section}</span>
                    {ev.participationType && <span className="text-mute">{ev.participationType}</span>}
                  </div>
                  <h2 className="mt-1.5 text-xl font-semibold leading-snug">{ev.title}</h2>
                  <p className="mt-2 line-clamp-2 text-sm text-mute">{ev.description || "Details not published."}</p>

                  <dl className="mt-4 space-y-1 border-t border-line pt-3 text-xs text-mute">
                    <div><dt className="inline font-semibold text-ink">Schedule: </dt><dd className="inline">{ev.timingConfirmed ? `${ev.dayIso} · ${ev.startTime}–${ev.endTime}` : "Pending confirmation"}</dd></div>
                    <div><dt className="inline font-semibold text-ink">Venue: </dt><dd className="inline">{ev.venue}</dd></div>
                    {ev.feeInfo && <div><dt className="inline font-semibold text-ink">Fee: </dt><dd className="inline">{ev.feeInfo}</dd></div>}
                    {ev.registrationDeadline && <div><dt className="inline font-semibold text-ink">Deadline: </dt><dd className="inline">{ev.registrationDeadline}</dd></div>}
                  </dl>

                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    <Link to={`/events/${encodeURIComponent(ev.slug || ev.id)}`} className="inline-flex h-11 flex-1 items-center justify-center rounded-[3px] bg-ink px-4 text-sm font-semibold text-white hover:bg-soot">
                      Details
                    </Link>
                    {ev.timingConfirmed && (
                      <button
                        type="button"
                        onClick={() => addDraftItem({
                          kind: "event",
                          title: ev.title,
                          date: ev.dayIso,
                          startTime: ev.startTime,
                          endTime: ev.endTime,
                          venue: ev.venue,
                          eventId: ev.id,
                          mapLocationId: ev.venue.toLowerCase() === "main entrance" ? "main" : undefined,
                        })}
                        className="inline-flex h-11 items-center gap-1 rounded-[3px] border border-line px-3.5 text-sm font-semibold hover:border-ink"
                      >
                        <PlusIcon size={15} weight="bold" /> Plan
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function EventDetailsPage({ eventId }: { eventId: string }) {
  const { addDraftItem } = useApp();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getEvents()
      .then((res) => {
        if (!active) return;
        const found = res.events.find((e) => e.id === eventId || e.slug === eventId) ?? null;
        setEvent(found);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load event details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [eventId]);

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-10 md:px-8"><LoadingBlock label="Loading event details…" rows={1} /></div>;
  if (error) return <div className="mx-auto max-w-5xl px-4 py-10 md:px-8"><ErrorBlock message={error} /></div>;
  if (!event) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
        <EmptyBlock title="Event not found" body="This event was not found in the published Central Events feed." action={<Link to="/events" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-4 text-sm font-semibold text-white">Back to Events</Link>} />
      </div>
    );
  }

  const mapHref = `/map?event=${encodeURIComponent(event.slug || event.id)}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <Link to="/events" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink">
        <ArrowLeftIcon size={16} weight="bold" /> All Events
      </Link>

      <div className="mt-6 overflow-hidden rounded-[4px] border border-line bg-white">
        {event.image && <img src={event.image} alt={event.title} className="aspect-[16/7] w-full object-cover" />}
        <div className="p-6 md:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-stage">{event.subGroup || event.section}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-5xl">{event.title}</h1>
          {event.description && <p className="mt-4 leading-relaxed text-mute">{event.description}</p>}

          <dl className="mt-8 grid gap-4 border-y border-line py-6 sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="text-xs font-bold uppercase text-mute">Schedule</dt><dd className="mt-1 font-semibold">{event.timingConfirmed ? `${event.dayIso} · ${event.startTime}–${event.endTime}` : "Pending confirmation"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-mute">Venue</dt><dd className="mt-1 font-semibold">{event.venue}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-mute">Participation</dt><dd className="mt-1 font-semibold">{event.participationType || "Not published"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-mute">Registration Fee</dt><dd className="mt-1 font-semibold">{event.feeInfo || "Not published"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-mute">Registration Deadline</dt><dd className="mt-1 font-semibold">{event.registrationDeadline || "Not published"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-mute">Eligibility</dt><dd className="mt-1 font-semibold">{event.eligibility || "Not published"}</dd></div>
          </dl>

          {event.rules && event.rules.length > 0 && (
            <div className="mt-6">
              <h2 className="text-xl font-semibold">Rules</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-mute">
                {event.rules.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={mapHref} className="inline-flex h-12 items-center gap-2 rounded-[3px] border border-ink/25 px-5 font-semibold text-ink hover:border-ink">
              <MapPinIcon size={18} weight="bold" /> View on Map
            </Link>
            <button
              type="button"
              disabled={!event.timingConfirmed}
              onClick={() => addDraftItem({
                kind: "event",
                title: event.title,
                date: event.dayIso,
                startTime: event.startTime,
                endTime: event.endTime,
                venue: event.venue,
                eventId: event.id,
              })}
              className="inline-flex h-12 items-center gap-2 rounded-[3px] bg-ink px-5 font-semibold text-white hover:bg-soot disabled:opacity-40"
            >
              <CalendarBlankIcon size={18} weight="bold" /> {event.timingConfirmed ? "Add to My Plan" : "Schedule Pending"}
            </button>
          </div>

          <div className="mt-6">
            <BackendGapNotice
              title="Event Registration Note"
              body="The COLOURS '27 API does not currently expose an event-registration submission endpoint (`event_registrations`). Visitor account passes can be created on the Passes page, and official event registrations are processed via Aditya University's central portal."
            />
          </div>
        </div>
      </div>
    </div>
  );
}
