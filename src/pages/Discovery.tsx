import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import {
  categories,
  events,
  getFestivalDataVersion,
  menuItems,
  rupee,
  stallNumber,
  stalls,
  subscribeFestivalData,
  type OfficialEventItem,
} from "@/data";
import { landmarks } from "../../interactive-3d-festival-model/src/venue";
import { Link, navigate, useLocation } from "@/lib/router";
import { planStore } from "@/lib/plan";
import { toast } from "@/components/ui/toast";
import { Icon } from "@/components/ui/Icon";
import { BlurCrossfadeIcon, ConfirmActionButton, ExpandablePanel, MaskReveal } from "@/components/ui/motion";
import { Button, Chip, EmptyState, PageHeader } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

type EventSection = "all" | OfficialEventItem["section"];

function eventDate(event: OfficialEventItem): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event.dayIso)) return "Date not published";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${event.dayIso}T12:00:00+05:30`));
}

function scheduleText(event: OfficialEventItem): string {
  return event.timingConfirmed && event.startTime !== "Pending" && event.endTime !== "Pending"
    ? `${eventDate(event)} · ${event.startTime}–${event.endTime}`
    : `${eventDate(event)} · Time not confirmed`;
}

function canAddEvent(event: OfficialEventItem): boolean {
  return event.timingConfirmed === true &&
    /^\d{4}-\d{2}-\d{2}$/.test(event.dayIso) &&
    /^\d{2}:\d{2}$/.test(event.startTime) &&
    /^\d{2}:\d{2}$/.test(event.endTime);
}

function addEventToPlan(event: OfficialEventItem) {
  if (!canAddEvent(event)) return;
  const result = planStore.addEvent({
    eventId: event.id,
    title: event.title,
    date: event.dayIso,
    startTime: event.startTime,
    endTime: event.endTime,
    venue: event.venue,
    feeInfo: event.feeInfo,
    registrationDeadline: event.registrationDeadline,
  });
  if (result === "added") toast(`${event.title} added to your plan`);
  else if (result === "wrong-date") toast(`Set your plan date to ${event.dayIso} first`);
  else if (result === "conflict") toast("This event overlaps with a stop already in your plan");
  else if (result === "outside-window") toast("This event is outside your planned arrival and departure times");
  else toast("The published event time is invalid");
}

export function EventsPage() {
  useSyncExternalStore(subscribeFestivalData, getFestivalDataVersion);
  const [search, setSearch] = useState("");
  const [section, setSection] = useState<EventSection>("all");
  const [day, setDay] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const visibleEvents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return [...events]
      .filter((event) => section === "all" || event.section === section)
      .filter((event) => day === "all" || event.dayIso === day)
      .filter((event) => !q || `${event.title} ${event.description ?? ""} ${event.subGroup ?? ""} ${event.venue}`.toLocaleLowerCase().includes(q))
      .sort((a, b) => `${a.dayIso}${a.startTime}`.localeCompare(`${b.dayIso}${b.startTime}`));
  }, [search, section, day]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader eyebrow="COLOURS ’27 · Discover" title={<>Festival <span className="text-[var(--primary)]">events</span></>}>
        Browse published sports, cultural and creative events. Schedules, eligibility and fees are shown only when provided by the official feed.
      </PageHeader>
      <section className="wrap py-6 sm:py-10">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="relative block">
            <span className="sr-only">Search events</span>
            <Icon name="search" size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events, categories or venues" className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-11 pr-4 text-sm outline-none focus:border-[var(--primary)]" />
          </label>
          <label className="flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm">
            <Icon name="calendar" size={15} className="text-[var(--primary)]" />
            <span className="sr-only">Filter by festival date</span>
            <select value={day} onChange={(event) => setDay(event.target.value)} className="min-w-0 flex-1 bg-transparent outline-none">
              <option value="all">All festival dates</option>
              <option value="2027-01-07">7 January</option>
              <option value="2027-01-08">8 January</option>
              <option value="2027-01-09">9 January</option>
            </select>
          </label>
        </div>
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          {(["all", "sports", "culturals", "creo"] as const).map((filter) => (
            <Chip key={filter} active={section === filter} onClick={() => setSection(filter)}>
              {filter === "all" ? "All events" : filter === "creo" ? "Competitions" : filter[0].toUpperCase() + filter.slice(1)}
            </Chip>
          ))}
        </div>
        <p className="mt-5 text-sm text-[var(--text-muted)]">{visibleEvents.length} published {visibleEvents.length === 1 ? "event" : "events"}</p>
        {visibleEvents.length ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleEvents.map((event) => {
              const isExpanded = expandedId === event.id;
              const isDimmed = expandedId !== null && !isExpanded;
              return (
                <article
                  key={event.id}
                  className={cn(
                    "overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-all duration-200",
                    isExpanded && "stage-active",
                    isDimmed && "stage-dim",
                  )}
                >
                  {event.image && <img src={event.image} alt="" loading="lazy" className="aspect-[16/8] w-full object-cover" />}
                  <div className="p-4 sm:p-5">
                    <p className="eyebrow">{event.subGroup || event.section}</p>
                    <h2 className="mt-1 font-serif text-xl font-semibold leading-tight">{event.title}</h2>
                    <p className={cn("mt-2 text-sm leading-relaxed text-[var(--text-muted)]", !isExpanded && "line-clamp-2")}>
                      {event.description || "Event details have not been published."}
                    </p>
                    <dl className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-3 text-xs">
                      <div><dt className="inline font-semibold">When: </dt><dd className="inline">{scheduleText(event)}</dd></div>
                      <div><dt className="inline font-semibold">Venue: </dt><dd className="inline">{event.venue || "Not published"}</dd></div>
                    </dl>
                    <ExpandablePanel open={isExpanded}>
                      <dl className="mt-3 space-y-1.5 rounded-xl bg-[var(--surface-2)] p-3 text-xs">
                        {event.participationType && <div><dt className="inline font-semibold">Format: </dt><dd className="inline">{event.participationType}</dd></div>}
                        {event.feeInfo && <div><dt className="inline font-semibold">Fee: </dt><dd className="inline">{event.feeInfo}</dd></div>}
                        {event.registrationDeadline && <div><dt className="inline font-semibold">Deadline: </dt><dd className="inline">{event.registrationDeadline}</dd></div>}
                        {event.eligibility && <div><dt className="inline font-semibold">Eligibility: </dt><dd className="inline">{event.eligibility}</dd></div>}
                      </dl>
                    </ExpandablePanel>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : event.id)}
                        className="tap inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]"
                      >
                        <BlurCrossfadeIcon stateKey={isExpanded ? "less" : "more"} name={isExpanded ? "close" : "plus"} size={14} />
                        <span>{isExpanded ? "Show less" : "Quick view"}</span>
                      </button>
                      <Button to={`/events/${encodeURIComponent(event.slug || event.id)}`} tone="cream" size="sm" iconRight="arrow">Details</Button>
                      {canAddEvent(event) && (
                        <ConfirmActionButton idleLabel="Add to plan" confirmedLabel="Added" onAction={() => addEventToPlan(event)} />
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState title="No matching events" body="Try another search or choose a different date or category." action={<Button tone="cream" onClick={() => { setSearch(""); setSection("all"); setDay("all"); }}>Clear filters</Button>} />
          </div>
        )}
      </section>
    </div>
  );
}

export function EventDetailsPage({ id }: { id: string }) {
  useSyncExternalStore(subscribeFestivalData, getFestivalDataVersion);
  const event = events.find((item) => item.id === id || item.slug === id);
  if (!event) {
    return <div className="wrap py-10"><EmptyState title="Event not found" body="This event may have been removed from the official feed." action={<Button to="/events" tone="burgundy">Browse events</Button>} /></div>;
  }
  const hasTime = canAddEvent(event);
  const hasVerifiedMapLocation = event.venue.trim().toLocaleLowerCase() === "main entrance";

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--surface-2)]">
        {event.image && <img src={event.image} alt="" className="absolute inset-y-0 right-0 hidden h-full w-1/2 object-cover lg:block" />}
        <div className="wrap relative py-8 sm:py-12 lg:max-w-7xl">
          <Link to="/events" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--primary)]"><Icon name="arrow" size={15} className="rotate-180" /> All events</Link>
          {event.image && (
            <MaskReveal>
              <img
                src={event.image}
                alt={`${event.title} banner`}
                className="mt-4 aspect-[16/9] w-full rounded-2xl object-cover lg:hidden"
              />
            </MaskReveal>
          )}
          <div className="mt-6 max-w-2xl">
            <p className="eyebrow">{event.subGroup || event.section}</p>
            <h1 className="mt-2 font-serif text-3xl font-medium leading-tight tracking-tight sm:text-5xl">{event.title}</h1>
            {event.description && <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">{event.description}</p>}
          </div>
        </div>
      </section>
      <section className="wrap grid gap-6 py-6 sm:py-10 lg:grid-cols-[1fr_19rem]">
        <div className="space-y-5">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Detail label="Date and time" value={hasTime ? `${eventDate(event)} · ${event.startTime}–${event.endTime}` : scheduleText(event)} />
            <Detail label="Venue" value={event.venue || "Not published"} />
            <Detail label="Participation" value={event.participationType || "Not published"} />
            <Detail label="Registration fee" value={event.feeInfo || "Not published"} />
            <Detail label="Registration deadline" value={event.registrationDeadline || "Not published"} />
            <Detail label="Eligibility" value={event.eligibility || "Not published"} />
          </dl>
          {event.rules?.length ? (
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <h2 className="font-serif text-xl font-semibold">Rules</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-muted)]">
                {event.rules.map((rule, index) => <li key={`${event.id}-rule-${index}`}>{rule}</li>)}
              </ul>
            </section>
          ) : null}
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">Venue map links are shown only when the official event venue has a verified festival-map association.</p>
        </div>
        <aside className="h-fit rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
          <h2 className="font-serif text-xl font-semibold">Plan your visit</h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{eventDate(event)} · {event.venue || "Venue not published"}</p>
          <div className="mt-4 flex flex-col gap-2">
            {hasTime ? <Button tone="burgundy" icon="plus" onClick={() => addEventToPlan(event)}>Add to My Plan</Button> : <Button tone="cream" disabled>Add to My Plan · time pending</Button>}
            {hasVerifiedMapLocation ? <Button to={`/map?event=${encodeURIComponent(event.slug || event.id)}`} tone="cream" icon="map">View on Map</Button> : <p className="rounded-xl bg-[var(--surface-2)] p-3 text-xs leading-relaxed text-[var(--text-muted)]">This venue is not linked to a verified map location yet.</p>}
            <Button to="/ai?agent=chat" tone="cream" icon="sparkle">Ask COLOURS AI</Button>
          </div>
        </aside>
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">{label}</dt><dd className="mt-1 text-sm font-medium leading-relaxed">{value}</dd></div>;
}

export function SearchPage() {
  useSyncExternalStore(subscribeFestivalData, getFestivalDataVersion);
  const { query } = useLocation();
  const initialQuery = query.get("q") || "";
  const [input, setInput] = useState(initialQuery);
  useEffect(() => setInput(initialQuery), [initialQuery]);
  const q = initialQuery.trim().toLocaleLowerCase();
  const eventResults = q ? events.filter((event) => `${event.title} ${event.description ?? ""} ${event.subGroup ?? ""} ${event.venue}`.toLocaleLowerCase().includes(q)).slice(0, 5) : [];
  const stallResults = q ? stalls.filter((stall) =>
    stall.allocationStatus === "confirmed" &&
    (!stall.status || stall.status === "active") &&
    `${stall.name} ${stall.vendor} ${stall.tagline} ${stall.stallNumber}`.toLocaleLowerCase().includes(q),
  ).slice(0, 5) : [];
  const dishResults = q ? menuItems.filter((item) => {
    const stall = stalls.find((candidate) => candidate.id === item.stallId);
    return item.available && stall?.allocationStatus === "confirmed" &&
      (!stall.status || stall.status === "active") &&
      `${item.name} ${item.description ?? ""} ${item.section}`.toLocaleLowerCase().includes(q);
  }).slice(0, 5) : [];
  const placeResults = q ? landmarks.filter((place) => `${place.name} ${place.location} ${place.tags ?? ""} ${place.description ?? ""}`.toLocaleLowerCase().includes(q)).slice(0, 5) : [];
  const categoryResults = q ? categories.filter((category) => category.isOfficial && category.name.toLocaleLowerCase().includes(q)).slice(0, 5) : [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    navigate(input.trim() ? `/search?q=${encodeURIComponent(input.trim())}` : "/search");
  };
  const resultCount = eventResults.length + stallResults.length + dishResults.length + placeResults.length + categoryResults.length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader eyebrow="COLOURS ’27 · Search" title={<>Find your <span className="text-[var(--primary)]">festival</span></>}>
        Search published events, confirmed stalls, available menu items and places present on the verified festival map.
      </PageHeader>
      <section className="wrap py-6 sm:py-10">
        <form onSubmit={submit} role="search" className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search all festival information</span>
            <Icon name="search" size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--primary)]" />
            <input autoFocus value={input} onChange={(event) => setInput(event.target.value)} placeholder="Events, dishes, stalls, places…" className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-11 pr-4 text-sm outline-none focus:border-[var(--primary)]" />
          </label>
          <Button type="submit" tone="burgundy">Search</Button>
        </form>

        {!q ? (
          <div className="mt-8">
            <h2 className="font-serif text-xl font-semibold">Explore by category</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {["Sports", "Culturals", "Food", "Games"].map((item) => <Link key={item} to={item === "Food" ? "/food" : item === "Games" ? "/games" : `/${item.toLowerCase()}`} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold hover:border-[var(--primary)]">{item}</Link>)}
            </div>
          </div>
        ) : (
          <div className="mt-7 space-y-7">
            <p className="text-sm text-[var(--text-muted)]">{resultCount} matching results for <strong className="text-[var(--text)]">“{initialQuery}”</strong></p>
            {eventResults.length > 0 && <ResultGroup title="Events">{eventResults.map((event) => <Link key={event.id} to={`/events/${encodeURIComponent(event.slug || event.id)}`} className="result-row"><span><strong>{event.title}</strong><small>{event.subGroup || event.section} · {scheduleText(event)}</small></span><Icon name="arrow" size={15} /></Link>)}</ResultGroup>}
            {dishResults.length > 0 && <ResultGroup title="Food">{dishResults.map((item) => <Link key={item.id} to={`/stalls/${encodeURIComponent(item.stallId)}?dish=${encodeURIComponent(item.id)}`} className="result-row"><span><strong>{item.name}</strong><small>{item.section} · {rupee(item.price)}</small></span><Icon name="arrow" size={15} /></Link>)}</ResultGroup>}
            {stallResults.length > 0 && <ResultGroup title="Stalls">{stallResults.map((stall) => <Link key={stall.id} to={`/stalls/${encodeURIComponent(stall.id)}`} className="result-row"><span><strong>{stall.name}</strong><small>Stall #{stallNumber(stall)} · {stall.tagline}</small></span><Icon name="arrow" size={15} /></Link>)}</ResultGroup>}
            {placeResults.length > 0 && <ResultGroup title="Map locations">{placeResults.map((place) => <Link key={place.id} to={`/map?location=${encodeURIComponent(place.id)}`} className="result-row"><span><strong>{place.name}</strong><small>{place.location}</small></span><Icon name="map" size={15} /></Link>)}</ResultGroup>}
            {categoryResults.length > 0 && <ResultGroup title="Categories">{categoryResults.map((category) => <Link key={category.id} to={category.section === "food" ? `/stalls?cat=${encodeURIComponent(category.id)}` : "/categories"} className="result-row"><span><strong>{category.name}</strong><small>{category.section}</small></span><Icon name="arrow" size={15} /></Link>)}</ResultGroup>}
            {resultCount === 0 && <EmptyState title="No results found" body="Try a different search term or browse events, food and the festival map." action={<Button to="/events" tone="burgundy">Explore festival</Button>} />}
          </div>
        )}
      </section>
    </div>
  );
}

function ResultGroup({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="mb-2 font-serif text-xl font-semibold">{title}</h2><div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">{children}</div></section>;
}

