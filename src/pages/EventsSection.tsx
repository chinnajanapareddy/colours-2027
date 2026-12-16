import { useMemo, useState } from "react";
import { events, type OfficialEventItem } from "@/data";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Button, Chip, PageHeader } from "@/components/ui/primitives";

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

  const list = useMemo(() => events.filter((e) => e.section === section), [section]);
  const groups = useMemo(
    () => Array.from(new Set(list.map((e) => e.subGroup || "Events"))),
    [list],
  );
  const visible = useMemo(
    () => (groupFilter === "all" ? list : list.filter((e) => (e.subGroup || "Events") === groupFilter)),
    [list, groupFilter],
  );

  return (
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader
        eyebrow={eyebrow}
        title={
          <>
            {title} <span className="text-[#F5B82E]">{highlight}</span>
          </>
        }
      >
        {subtitle}
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        <div className="mb-5 flex flex-wrap gap-2">
          <Button to="/sports" tone={section === "sports" ? "crimson" : "white"} size="sm">
            Sports (23)
          </Button>
          <Button to="/culturals" tone={section === "culturals" ? "crimson" : "white"} size="sm">
            Culturals (5)
          </Button>
          <Button to="/creo" tone={section === "creo" ? "crimson" : "white"} size="sm">
            Creo (9)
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((ev) => (
            <article
              key={ev.id}
              className="card-fest lift flex flex-col justify-between p-5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white"
                    style={{ background: accentColor }}
                  >
                    <Icon name={icon} size={12} /> {ev.subGroup || section}
                  </span>
                  {ev.participationType && (
                    <span className="rounded-full bg-[#FFF6DE] px-2.5 py-1 text-[11px] font-bold text-[#241A16]">
                      {ev.participationType}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl uppercase leading-snug text-[#241A16]">
                  {ev.title}
                </h2>
                <p className="mt-1.5 text-sm text-[#78665A]">{ev.description}</p>
              </div>

              <div className="mt-4 border-t border-[#241A16]/10 pt-3">
                <p className="text-xs text-[#78665A]">
                  <strong className="text-[#241A16]">Schedule &amp; Fee:</strong>{" "}
                  {ev.timingConfirmed ? `${ev.dayIso} · ${ev.startTime}–${ev.endTime}` : "Pending official confirmation"}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" tone="tomato" onClick={() => setSelected(ev)} className="flex-1">
                    Event Details
                  </Button>
                  <Button size="sm" tone="cream" to={`/ai?agent=chat`} icon="sparkle">
                    Ask AI
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-[#241A16]/10 bg-white p-4 text-xs text-[#78665A]">
          Timings, registration deadlines, and participation fees are shown strictly when released in official Aditya University COLOURS 2027 circulars. Items marked &ldquo;Pending&rdquo; will be updated by festival administrators once verified.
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
            className="w-full max-w-lg rounded-3xl bg-[#FFF6DE] p-6 text-[#241A16] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#9E2424]">
                  {selected.subGroup || section}
                </p>
                <h3 className="font-display mt-1 text-2xl uppercase">{selected.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close event details"
                onClick={() => setSelected(null)}
                className="grid size-9 place-items-center rounded-full bg-white text-[#241A16] hover:bg-[#F5B82E]"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#78665A]">{selected.description}</p>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-white p-3">
                <dt className="font-semibold text-[#78665A]">Participation Type</dt>
                <dd className="mt-1 font-bold text-[#241A16]">{selected.participationType || "Official Event"}</dd>
              </div>
              <div className="rounded-2xl bg-white p-3">
                <dt className="font-semibold text-[#78665A]">Timing</dt>
                <dd className="mt-1 font-bold text-[#241A16]">
                  {selected.timingConfirmed ? `${selected.dayIso} · ${selected.startTime}` : "Pending Confirmation"}
                </dd>
              </div>
              <div className="rounded-2xl bg-white p-3">
                <dt className="font-semibold text-[#78665A]">Fee / Registration</dt>
                <dd className="mt-1 font-bold text-[#241A16]">{selected.feeInfo || "Pending Confirmation"}</dd>
              </div>
              <div className="rounded-2xl bg-white p-3">
                <dt className="font-semibold text-[#78665A]">Venue</dt>
                <dd className="mt-1 font-bold text-[#241A16]">{selected.venue}</dd>
              </div>
            </dl>

            {selected.eligibility && (
              <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-xs text-[#78665A]">
                <strong className="text-[#241A16]">Eligibility: </strong>
                {selected.eligibility}
              </p>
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
      subtitle="All 23 national-level sports events across Team & Individual Sports, Running, Relays, Jumping, and Throwing at Aditya University."
      accentColor="#D94332"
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
      subtitle="Official music, drama, classical and western dance showcases on the Aditya University Main Stage."
      accentColor="#9E2424"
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
      subtitle="Fine arts, Spot Photography, Sahityam, Mehendi, Movie Making, Fashion Show, Rangoli, Dumb Charades, and Treasure Hunt."
      accentColor="#7C3AED"
      icon="star"
    />
  );
}
