import { useState } from "react";
import { events, type OfficialEventItem } from "@/data";
import { Icon, type IconName } from "@/components/ui/Icon";
import { BlurCrossfadeIcon, ExpandablePanel } from "@/components/ui/motion";
import { Button, Chip, PageHeader } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

function EventSectionPage({
  section,
  eyebrow,
  title,
  highlight,
  subtitle,
  accentColor,
  icon,
}: {
  section: "sports" | "culturals" | "creo";
  eyebrow: string;
  title: string;
  highlight: string;
  subtitle: string;
  accentColor: string;
  icon: IconName;
}) {
  const [groupFilter, setGroupFilter] = useState("all");
  const [selected, setSelected] = useState<OfficialEventItem | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const list = events.filter((e) => e.section === section);
  const groups = Array.from(new Set(list.map((e) => e.subGroup || "Events")));
  const visible = groupFilter === "all" ? list : list.filter((e) => (e.subGroup || "Events") === groupFilter);
  const sportsCount = events.filter((event) => event.section === "sports").length;
  const culturalsCount = events.filter((event) => event.section === "culturals").length;
  const creoCount = events.filter((event) => event.section === "creo").length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow={eyebrow}
        title={
          <>
            {title} <span className="text-[var(--gold)]">{highlight}</span>
          </>
        }
      >
        {subtitle}
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        <div className="mb-5 flex flex-wrap gap-2">
          <Button to="/sports" tone={section === "sports" ? "crimson" : "white"} size="sm">
            Sports ({sportsCount})
          </Button>
          <Button to="/culturals" tone={section === "culturals" ? "crimson" : "white"} size="sm">
            Culturals ({culturalsCount})
          </Button>
          <Button to="/creo" tone={section === "creo" ? "crimson" : "white"} size="sm">
            Creo ({creoCount})
          </Button>
        </div>
        {groups.length > 1 && (
          <div className="mb-6 flex flex-wrap gap-2">
            <Chip active={groupFilter === "all"} onClick={() => setGroupFilter("all")}>
              All ({list.length})
            </Chip>
            {groups.map((g) => (
              <Chip key={g} active={groupFilter === g} onClick={() => setGroupFilter(g)}>
                {g}
              </Chip>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((ev) => {
            const isExpanded = expandedId === ev.id;
            const isDimmed = expandedId !== null && !isExpanded;
            return (
              <article
                key={ev.id}
                className={cn(
                  "card-fest lift flex min-w-0 flex-col justify-between p-5 transition-all duration-200",
                  isExpanded && "stage-active",
                  isDimmed && "stage-dim",
                )}
              >
              {ev.image && (
                <img
                  src={ev.image}
                  alt={`${ev.title} banner`}
                  loading="lazy"
                  decoding="async"
                  className="mb-4 aspect-video w-full rounded-2xl object-cover"
                />
              )}
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white"
                    style={{ background: accentColor }}
                  >
                    <Icon name={icon} size={12} /> {ev.subGroup || section}
                  </span>
                  {ev.participationType && (
                    <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold text-[var(--text)]">
                      {ev.participationType}
                    </span>
                  )}
                </div>
                <h2 className="font-display break-words text-xl uppercase leading-snug text-[var(--text)]">
                  {ev.title}
                </h2>
                <p className="mt-1.5 text-sm text-[var(--text-muted)]">{ev.description}</p>
              </div>

              <div className="mt-4 border-t border-[var(--border)] pt-3">
                <p className="text-xs text-[var(--text-muted)]">
                  <strong className="text-[var(--text)]">Schedule &amp; Fee:</strong>{" "}
                  {ev.timingConfirmed ? `${ev.dayIso} · ${ev.startTime}–${ev.endTime}` : "Pending official confirmation"}
                </p>
                <ExpandablePanel open={isExpanded}>
                  <div className="mt-3 space-y-1.5 rounded-xl bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)]">
                    <p><strong className="text-[var(--text)]">Venue:</strong> {ev.venue || "To be announced"}</p>
                    {ev.feeInfo && <p><strong className="text-[var(--text)]">Fee:</strong> {ev.feeInfo}</p>}
                    {ev.registrationDeadline && <p><strong className="text-[var(--text)]">Deadline:</strong> {ev.registrationDeadline}</p>}
                    {ev.eligibility && <p><strong className="text-[var(--text)]">Eligibility:</strong> {ev.eligibility}</p>}
                  </div>
                </ExpandablePanel>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                    className="tap inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--primary)]"
                  >
                    <BlurCrossfadeIcon stateKey={isExpanded ? "less" : "more"} name={isExpanded ? "close" : "plus"} size={14} />
                    <span>{isExpanded ? "Less" : "Quick info"}</span>
                  </button>
                  <Button size="sm" tone="tomato" onClick={() => setSelected(ev)} className="flex-1">
                    Event Details
                  </Button>
                  <Button size="sm" tone="cream" to={`/ai?agent=chat`} icon="sparkle">
                    Ask AI
                  </Button>
                </div>
              </div>
            </article>
            );
          })}
        </div>

        <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-muted)]">
          Event details are synced from Aditya University&rsquo;s Central Events feed. Confirm registration deadlines and eligibility with the official organizers.
        </div>
      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#241A16]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-[var(--bg)] p-6 text-[var(--text)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                  {selected.subGroup || section}
                </p>
                <h3 className="font-display mt-1 text-2xl uppercase">{selected.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close event details"
                onClick={() => setSelected(null)}
                className="grid size-9 place-items-center rounded-full bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--gold)]"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">{selected.description}</p>

            <dl className="mt-5 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-2xl bg-[var(--surface)] p-3">
                <dt className="font-semibold text-[var(--text-muted)]">Participation Type</dt>
                <dd className="mt-1 font-bold text-[var(--text)]">{selected.participationType || "Official Event"}</dd>
              </div>
              <div className="rounded-2xl bg-[var(--surface)] p-3">
                <dt className="font-semibold text-[var(--text-muted)]">Timing</dt>
                <dd className="mt-1 font-bold text-[var(--text)]">
                  {selected.timingConfirmed ? `${selected.dayIso} · ${selected.startTime}` : "Pending Confirmation"}
                </dd>
              </div>
              <div className="rounded-2xl bg-[var(--surface)] p-3">
                <dt className="font-semibold text-[var(--text-muted)]">Fee / Registration</dt>
                <dd className="mt-1 font-bold text-[var(--text)]">{selected.feeInfo || "Pending Confirmation"}</dd>
              </div>
              <div className="rounded-2xl bg-[var(--surface)] p-3">
                <dt className="font-semibold text-[var(--text-muted)]">Registration Deadline</dt>
                <dd className="mt-1 font-bold text-[var(--text)]">{selected.registrationDeadline || "Not published"}</dd>
              </div>
              <div className="rounded-2xl bg-[var(--surface)] p-3">
                <dt className="font-semibold text-[var(--text-muted)]">Venue</dt>
                <dd className="mt-1 font-bold text-[var(--text)]">{selected.venue}</dd>
              </div>
            </dl>

            {selected.eligibility && (
              <p className="mt-4 rounded-2xl bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
                <strong className="text-[var(--text)]">Eligibility: </strong>
                {selected.eligibility}
              </p>
            )}

            {selected.rules && selected.rules.length > 0 && (
              <div className="mt-4 rounded-2xl bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-muted)]">
                <strong className="text-[var(--text)]">Rules</strong>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {selected.rules.map((rule, index) => <li key={`${selected.id}-rule-${index}`}>{rule}</li>)}
                </ul>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button tone="ink" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SportsPage() {
  return (
    <EventSectionPage
      section="sports"
      eyebrow="COLOURS 2027 · Sports"
      title="OFFICIAL"
      highlight="SPORTS"
      subtitle="Explore the published sports competitions and schedules at Aditya University."
      accentColor="#681B2C"
      icon="flame"
    />
  );
}

export function CulturalsPage() {
  return (
    <EventSectionPage
      section="culturals"
      eyebrow="COLOURS 2027 · Culturals"
      title="STAGE &"
      highlight="CULTURALS"
      subtitle="Explore published music, drama, classical and western dance events."
      accentColor="#681B2C"
      icon="sparkle"
    />
  );
}

export function CreoPage() {
  return (
    <EventSectionPage
      section="creo"
      eyebrow="COLOURS 2027 · Creo"
      title="9 CREATIVE"
      highlight="CREO EVENTS"
      subtitle="Explore published creative arts and competition events."
      accentColor="#681B2C"
      icon="star"
    />
  );
}
