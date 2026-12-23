import { ArrowRightIcon, MapPinIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Glyph } from "@/components/Glyph";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { STRANDS, tint } from "@/data/strands";
import { useApp } from "@/lib/appContext";
import { Link, navigate } from "@/lib/router";
import { cn } from "@/utils/cn";

function EditorialHero() {
  const { bundle } = useApp();
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, { amount: 0.35 });
  const still = useReducedMotion();
  const running = playing && visible && !still;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setActive((a) => (a + 1) % STRANDS.length), 3600);
    return () => clearInterval(t);
  }, [running]);

  const pick = (i: number) => {
    setPlaying(false);
    setActive(i);
  };

  return (
    <section ref={ref} aria-label="Welcome" className="flex min-h-[calc(100svh-4rem)] flex-col border-b border-line">
      <h1 className="sr-only">COLOURS ’27, Aditya University’s food, culture, sports and entertainment festival</h1>

      <div className="strips min-h-[21rem] flex-1 px-4 pt-3 md:px-8">
        {STRANDS.map((s, i) => {
          const on = i === active;
          return (
            <div
              key={s.id}
              className="relative flex min-w-0 basis-0 flex-col transition-[flex-grow] duration-[900ms] ease-widen"
              style={{ ...tint(s.id), flexGrow: on ? "var(--open)" : 1 }}
              onPointerEnter={(e) => e.pointerType === "mouse" && pick(i)}
            >
              <div className="h-[clamp(4.25rem,14svh,9rem)] shrink-0 overflow-hidden pt-1 [--sw:10px] md:[--sw:clamp(17px,1.95vw,34px)]">
                <div className="glyph-box animate-rise h-full" style={{ animationDelay: `${i * 55}ms` }}>
                  <Glyph ch={s.letter} />
                </div>
              </div>

              <div className="animate-unroll relative mt-2 min-h-0 flex-1 overflow-hidden bg-(--c) md:mt-3" style={{ animationDelay: `${200 + i * 70}ms` }}>
                <img
                  src={s.photo}
                  alt={s.alt}
                  draggable={false}
                  className="absolute inset-y-0 left-1/2 h-full w-(--open-w) max-w-none -translate-x-1/2 object-cover"
                  style={{ objectPosition: s.focus }}
                />
                <div className={cn("absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-(--c) from-15% to-transparent transition-opacity duration-500", on ? "opacity-100" : "opacity-60")} />

                <span
                  className={cn(
                    "absolute bottom-3 left-1/2 -translate-x-1/2 rotate-180 font-semibold text-(--on) transition-opacity duration-300 [writing-mode:vertical-rl]",
                    "md:bottom-4 md:left-4 md:translate-x-0 md:rotate-0 md:text-xl md:[writing-mode:horizontal-tb]",
                    on ? "opacity-0" : "opacity-100 delay-300",
                  )}
                  aria-hidden="true"
                >
                  {s.name}
                </span>

                <div
                  className={cn(
                    "absolute bottom-0 left-0 w-(--open-w) p-3 text-(--on) transition-opacity md:p-5",
                    on ? "opacity-100 delay-300 duration-500" : "opacity-0 duration-150",
                  )}
                  aria-hidden={!on}
                >
                  <p className="flex flex-wrap items-baseline gap-x-3 leading-none">
                    <span className="text-3xl font-semibold tracking-tight font-stretch-125% md:text-5xl">{s.name}</span>
                  </p>
                  <p className="mt-2 max-w-[24rem] text-[0.9375rem] leading-snug md:mt-3 md:text-lg [@media(max-height:720px)_and_(max-width:767px)]:hidden">{s.line}</p>
                </div>
              </div>

              <button
                type="button"
                aria-label={on ? `Explore ${s.name.toLowerCase()}` : `Show ${s.name}`}
                className="absolute inset-0 z-10"
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && pick(i)}
                onClick={() => {
                  if (!on) return pick(i);
                  if (s.id === "food") return navigate("/food");
                  if (s.id === "sport") return navigate("/events?section=sports");
                  if (s.id === "art") return navigate("/events?section=creo");
                  return navigate("/events?section=culturals");
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 md:px-8">
        <div>
          <p className="text-xl font-semibold tracking-[-0.015em] md:text-2xl">
            {bundle?.festival?.dates || "7–9 January 2027"} · {bundle?.festival?.institution || "Aditya University"}
          </p>
          <p className="text-sm text-mute">
            {bundle?.festival?.venue || "Aditya University, Surampalem"}
            {bundle?.stats?.totalStalls ? ` · ${bundle.stats.totalStalls} Stall Slots` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!still && (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause gallery" : "Play gallery"}
              className="grid size-11 place-items-center rounded-[3px] border border-line text-ink hover:border-ink"
            >
              {playing ? <PauseIcon size={18} weight="bold" /> : <PlayIcon size={18} weight="fill" />}
            </button>
          )}
          <Link to="/events" className="inline-flex h-11 items-center gap-2 rounded-[3px] bg-ink px-5 text-sm font-semibold text-white hover:bg-soot">
            Explore Events <ArrowRightIcon size={16} weight="bold" />
          </Link>
          <Link to="/food" className="inline-flex h-11 items-center rounded-[3px] border border-ink/25 px-5 text-sm font-semibold text-ink hover:border-ink">
            Food &amp; Stalls
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  const { bundle, festivalLoading, festivalError, reloadFestival } = useApp();

  const featuredEvents = (bundle?.events ?? []).slice(0, 6);
  const confirmedStalls = (bundle?.stalls ?? []).filter((s) => s.allocationStatus === "confirmed" && s.status === "active").slice(0, 6);
  const featuredCategories = (bundle?.categories ?? []).filter((c) => c.section === "food" && c.isSelectable).slice(0, 8);
  const activeOffers = (bundle?.offers ?? []).slice(0, 4);
  const announcements = (bundle?.announcements ?? []).filter((a) => a.active).slice(0, 3);

  return (
    <div className="bg-white text-ink">
      <EditorialHero />

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-12 md:px-8 md:py-16">
        {festivalLoading && !bundle && <LoadingBlock label="Syncing live festival data from PostgreSQL & Central Events…" rows={3} />}
        {festivalError && !bundle && <ErrorBlock message={festivalError} onRetry={reloadFestival} />}

        {announcements.length > 0 && (
          <section aria-label="Festival highlights">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Festival Highlights</h2>
              <Link to="/events" className="text-sm font-semibold text-art underline underline-offset-4">All schedules</Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {announcements.map((a) => (
                <article key={a.id} className="rounded-[4px] border border-line bg-mist/50 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-fiesta">{a.category}</p>
                  <h3 className="mt-1 text-lg font-semibold text-ink">{a.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mute">{a.body}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {bundle && (
          <>
            <section aria-label="Featured events">
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-mute">Central Events Feed</p>
                  <h2 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Featured Events</h2>
                </div>
                <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4">
                  View all {bundle.events.length} <ArrowRightIcon size={15} weight="bold" />
                </Link>
              </div>
              {featuredEvents.length ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {featuredEvents.map((ev) => (
                    <Link key={ev.id} to={`/events/${encodeURIComponent(ev.slug || ev.id)}`} className="group overflow-hidden rounded-[4px] border border-line bg-white transition-colors hover:border-ink">
                      {ev.image && <img src={ev.image} alt={ev.title} loading="lazy" className="aspect-video w-full object-cover" />}
                      <div className="p-5">
                        <p className="text-xs font-bold uppercase tracking-wider text-stage">{ev.subGroup || ev.section}</p>
                        <h3 className="mt-1 text-xl font-semibold leading-snug group-hover:underline">{ev.title}</h3>
                        <p className="mt-2 text-sm text-mute">
                          {ev.timingConfirmed ? `${ev.dayIso} · ${ev.startTime}–${ev.endTime}` : "Schedule pending"} · {ev.venue}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyBlock title="No events published yet" body="Events will appear here once published in the festival feed." />
              )}
            </section>

            <section aria-label="Food categories">
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-mute">Official Fete Categories</p>
                  <h2 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Food &amp; Flavours</h2>
                </div>
                <Link to="/food" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4">
                  Explore menu &amp; stalls <ArrowRightIcon size={15} weight="bold" />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {featuredCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/food?category=${encodeURIComponent(cat.id)}`}
                    className="group relative flex aspect-[4/3] items-end overflow-hidden rounded-[4px] border border-line bg-mist p-4"
                  >
                    {cat.image && (
                      <img src={cat.image} alt={cat.name} loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/25 to-transparent" />
                    <span className="relative font-semibold text-white">{cat.name}</span>
                  </Link>
                ))}
              </div>
            </section>

            <section aria-label="Confirmed food stalls">
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-mute">Live Stall Directory</p>
                  <h2 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">Trending Food Stalls</h2>
                </div>
                <Link to="/food" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4">
                  All stalls <ArrowRightIcon size={15} weight="bold" />
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {confirmedStalls.map((stall) => (
                  <Link key={stall.id} to={`/stalls/${encodeURIComponent(stall.id)}`} className="group overflow-hidden rounded-[4px] border border-line bg-white transition-colors hover:border-ink">
                    <div className="relative aspect-[16/10] bg-mist">
                      <img src={stall.image} alt={stall.name} loading="lazy" className="size-full object-cover" />
                      <span className="absolute left-3 top-3 rounded-[3px] bg-ink px-2.5 py-1 text-xs font-bold text-white">
                        Stall #{stall.stallNumber}
                      </span>
                    </div>
                    <div className="p-5">
                      <h3 className="text-xl font-semibold group-hover:underline">{stall.name}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-mute">{stall.tagline || stall.description}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {activeOffers.length > 0 && (
              <section aria-label="Active offers">
                <div className="mb-6 flex items-baseline justify-between gap-4">
                  <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Active Offers</h2>
                  <Link to="/offers" className="text-sm font-semibold underline underline-offset-4">All offers</Link>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {activeOffers.map((offer) => (
                    <Link key={offer.id} to={`/stalls/${encodeURIComponent(offer.stallId)}`} className="rounded-[4px] border border-line bg-white p-4 transition-colors hover:border-ink">
                      <span className="inline-block rounded-[3px] bg-food px-2 py-0.5 text-xs font-bold text-ink">{offer.type}</span>
                      <h3 className="mt-2 font-semibold">{offer.title}</h3>
                      <p className="mt-1 text-sm text-mute line-clamp-2">{offer.description}</p>
                      <p className="mt-3 text-lg font-bold text-ink">
                        ₹{offer.offerPrice}{" "}
                        <span className="text-sm font-normal text-mute line-through">₹{offer.originalPrice}</span>
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section aria-label="Campus map preview" className="grid items-center gap-8 rounded-[4px] border border-line bg-mist/60 p-6 md:grid-cols-[1.2fr_1fr] md:p-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-sport">Festival Ground Navigation</p>
                <h2 className="mt-1 text-3xl font-semibold tracking-tight">Explore the {bundle.stats.totalStalls || 152}-Stall Campus Map</h2>
                <p className="mt-3 text-mute">
                  Locate verified stalls, festival stages, dining areas, first aid, and campus facilities using real coordinates from PostgreSQL.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/map" className="inline-flex h-12 items-center gap-2 rounded-[3px] bg-ink px-5 font-semibold text-white hover:bg-soot">
                    <MapPinIcon size={18} weight="bold" /> Open Festival Map
                  </Link>
                  <Link to="/ask" className="inline-flex h-12 items-center rounded-[3px] border border-ink/25 px-5 font-semibold text-ink hover:border-ink">
                    Ask COLOURS AI
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-[4px] border border-line bg-white p-4">
                  <p className="text-2xl font-bold">{bundle.stats.totalStalls ?? 152}</p>
                  <p className="text-mute">Total Stall Slots</p>
                </div>
                <div className="rounded-[4px] border border-line bg-white p-4">
                  <p className="text-2xl font-bold text-sport">{bundle.stats.confirmedStalls ?? confirmedStalls.length}</p>
                  <p className="text-mute">Confirmed Stalls</p>
                </div>
                <div className="rounded-[4px] border border-line bg-white p-4">
                  <p className="text-2xl font-bold">{bundle.events.length}</p>
                  <p className="text-mute">Published Events</p>
                </div>
                <div className="rounded-[4px] border border-line bg-white p-4">
                  <p className="text-2xl font-bold">{bundle.facilities.length}</p>
                  <p className="text-mute">Verified Facilities</p>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
