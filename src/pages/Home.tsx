import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import hero from "@/assets/hero.jpg";
import biryani from "@/assets/food/biryani.jpg";
import momos from "@/assets/food/momos.jpg";
import chaat from "@/assets/food/chaat.jpg";
import pizza from "@/assets/food/pizza.jpg";
import { announcements, categories, events, festival, menuItems, offers, rupee, stallById, stallNumber, stalls } from "@/data";
import { Link, navigate } from "@/lib/router";
import { AGENTS, aiConnected } from "@/services/agents";
import { CategoryTile, FavouriteButton, OfferCard, StallCard, addDishToPlan } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { RubberBandCarousel } from "@/components/ui/motion";
import { Button, DietMark, SampleNotice } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

function SectionTitle({
  kicker,
  title,
  action,
}: {
  kicker: string;
  title: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-7">
      <div className="min-w-0">
        <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[var(--primary)]">{kicker}</p>
        <h2 className="mt-1 font-serif text-[1.6rem] font-bold leading-[1.06] tracking-tight text-[var(--text)] sm:text-4xl">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

/* ───────── Dedicated Mobile-First Above-The-Fold Hero + Desktop Split Hero ───────── */
function HomeHero() {
  const [query, setQuery] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    navigate(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search");
  };

  const mobileCategories: { label: string; icon: "fork" | "flame" | "star" | "tag" | "sparkle" | "grid"; to?: string }[] = [
    { label: "Food", icon: "fork", to: "/food" },
    { label: "Culturals", icon: "star", to: "/culturals" },
    { label: "Games", icon: "sparkle", to: "/games" },
    { label: "Sports", icon: "flame", to: "/sports" },
    { label: "Competitions", icon: "tag", to: "/creo" },
    { label: "More", icon: "grid" },
  ];

  const trendingStalls = stalls
    .filter((s) => s.allocationStatus === "confirmed" && s.status === "active")
    .slice(0, 6);

  return (
    <section className="relative overflow-hidden bg-[var(--bg)] pb-5 pt-2 sm:pb-10 sm:pt-5">
      {/* ─── Mobile editorial layout ─── */}
      <div className="wrap lg:hidden">
        <div className="pt-3">
          <p className="eyebrow">Aditya University presents</p>
          <h1 className="mt-2 font-serif text-[clamp(2.55rem,12vw,4rem)] font-medium leading-[0.98] tracking-[-0.06em] text-[var(--text)]">
            COLOURS <span className="text-[var(--primary)]">&rsquo;27</span>
          </h1>
          <p className="mt-2 max-w-[19rem] font-serif text-lg italic leading-snug text-[var(--text)]">
            A three-day food, culture &amp; campus festival
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-[var(--text)]">
            <span className="inline-flex items-center gap-1.5"><Icon name="calendar" size={14} className="text-[var(--primary)]" /> 7–9 January 2027</span>
            <span className="hidden text-[var(--border)] min-[390px]:inline">|</span>
            <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={14} className="text-[var(--primary)]" /> Surampalem</span>
          </div>
        </div>
        <Link to="/welcome" className="group relative mt-4 block aspect-[4/2.5] overflow-hidden rounded-2xl bg-[var(--surface-2)]">
          <img src={hero} alt="Festival lights and food stalls at COLOURS" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full border border-white/60 bg-black/25 px-3 py-2 text-xs font-semibold text-white">
            <Icon name="play" size={14} /> Watch festival teaser
          </span>
        </Link>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button to="/events" tone="burgundy" size="sm" iconRight="arrow" className="!min-h-11 !px-3 !text-xs">
            Explore Festival
          </Button>
          <Button to="/map" tone="white" size="sm" icon="map" className="!min-h-11 !px-3 !text-xs">
            View Map
          </Button>
        </div>

        <form
          onSubmit={submit}
          role="search"
          className="mt-3 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 pl-3.5"
        >
          <label className="sr-only" htmlFor="mobile-home-q">
            Search events, food, stalls and places
          </label>
          <Icon name="search" size={15} className="shrink-0 text-[var(--primary)]" />
          <input
            id="mobile-home-q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search events, food or places…"
            className="min-h-9 min-w-0 flex-1 bg-transparent text-xs font-medium text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
          />
          <button
            type="submit"
            aria-label="Search festival"
            className="tap grid size-9 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-white"
          >
            <Icon name="arrow" size={14} />
          </button>
        </form>

        <div className="mt-4 grid grid-cols-3 gap-2 min-[390px]:grid-cols-6">
          {mobileCategories.map((c) =>
            c.to ? (
              <Link
                key={c.label}
                to={c.to}
                className="tap flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1 py-2 text-center"
              >
                <span className="grid size-7 place-items-center rounded-lg bg-[var(--surface-2)] text-[var(--primary)]">
                  <Icon name={c.icon} size={14} />
                </span>
                <span className="line-clamp-2 text-[9.5px] font-semibold leading-tight text-[var(--text)]">
                  {c.label}
                </span>
              </Link>
            ) : (
              <button
                key={c.label}
                type="button"
                onClick={() => window.dispatchEvent(new Event("colours:open-menu"))}
                className="tap flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1 py-2 text-center"
              >
                <span className="grid size-7 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
                  <Icon name={c.icon} size={14} />
                </span>
                <span className="text-[9.5px] font-semibold leading-tight text-[var(--text)]">
                  {c.label}
                </span>
              </button>
            ),
          )}
        </div>

        {/* Above/Near-Fold Trending Stalls Carousel */}
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[var(--text)]">Trending stalls</h2>
            <Link to="/stalls" className="text-xs font-bold text-[var(--primary)]">
              View All →
            </Link>
          </div>
          <RubberBandCarousel
            ariaLabel="Trending stalls carousel"
            className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 no-scrollbar"
          >
            {trendingStalls.map((st) => (
              <Link
                key={st.id}
                to={`/stalls/${st.id}`}
                className="card-fest tap group w-[43vw] min-w-[144px] max-w-[172px] shrink-0 snap-start overflow-hidden"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-[var(--surface-2)]">
                  <img src={st.image} alt={st.name} loading="lazy" className="size-full object-cover" />
                  <FavouriteButton id={`stall:${st.id}`} label={st.name} className="absolute right-2 top-2 !size-7" />
                </div>
                <div className="p-2.5">
                  <p className="truncate font-serif text-xs font-bold text-[var(--text)]">{st.name}</p>
                  <p className="mt-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                    Stall #{stallNumber(st)}
                  </p>
                </div>
              </Link>
            ))}
          </RubberBandCarousel>
        </div>

        {/* Mobile Festival Highlights Strip */}
        <div className="mt-4 overflow-hidden rounded-2xl bg-[var(--primary)] p-4 text-white">
          <div className="grid grid-cols-[auto_1fr] items-center gap-3">
            <div className="pr-1">
              <p className="font-serif text-base font-bold italic leading-tight">
                Festival
                <br />
                Highlights
              </p>
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-center">
              {[
                { label: "Live Music", icon: "star" as const, to: "/culturals" },
                { label: "Contests", icon: "flame" as const, to: "/creo" },
                { label: "Games", icon: "sparkle" as const, to: "/games" },
                { label: "Sports", icon: "compass" as const, to: "/sports" },
              ].map((h) => (
                <Link
                  key={h.label}
                  to={h.to}
                  className="tap flex flex-col items-center justify-center rounded-xl bg-white/10 px-1 py-2 transition hover:bg-white/15"
                >
                  <Icon name={h.icon} size={15} className="text-white/85" />
                  <span className="mt-1 text-[9.5px] font-semibold leading-tight text-white">{h.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── Desktop editorial hero ─── */}
      <div className="wrap hidden lg:block">
        <div className="relative grid min-h-[520px] grid-cols-[0.95fr_1.05fr] border-b border-[var(--border)]">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col justify-center py-14 pr-10 xl:py-20 xl:pr-16"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[var(--primary)]">
              ADITYA UNIVERSITY PRESENTS
            </p>
            <h1 className="mt-4 font-serif text-7xl font-medium leading-[0.9] tracking-[-0.06em] text-[var(--text)] xl:text-8xl">
              COLOURS <span className="text-[var(--primary)]">&rsquo;27</span>
            </h1>
            <p className="mt-3 max-w-md font-serif text-2xl italic leading-snug text-[var(--text)]">
              A three-day food, culture &amp; campus festival
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-sm font-semibold text-[var(--text)]">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="calendar" size={15} className="text-[var(--primary)]" /> {festival.dates}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="pin" size={15} className="text-[var(--primary)]" /> Aditya University, Surampalem
              </span>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/events" tone="burgundy" size="md" iconRight="arrow">
                Explore Festival
              </Button>
              <Button to="/map" tone="white" size="md" icon="map">
                View Festival Map
              </Button>
            </div>

            <form
              onSubmit={submit}
              role="search"
              className="mt-6 flex w-full max-w-md items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5"
            >
              <label className="sr-only" htmlFor="home-q">
                Search events, food, stalls and places
              </label>
              <Icon name="search" size={16} className="ml-3 shrink-0 text-[var(--primary)]" />
              <input
                id="home-q"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search events, food or places…"
                className="min-h-10 min-w-0 flex-1 bg-transparent px-1 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
              />
              <button
                type="submit"
                className="tap min-h-10 shrink-0 rounded-full bg-[var(--primary)] px-4 text-xs font-bold text-white transition hover:bg-[var(--primary-hover)]"
              >
                Search
              </button>
            </form>
          </motion.div>

          <div className="relative min-h-full overflow-hidden rounded-bl-[8rem]">
            <img src={hero} alt="Festival lights and food stalls at COLOURS" className="absolute inset-0 size-full object-cover object-center" />
            <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            <Link to="/welcome" className="absolute bottom-7 right-7 inline-flex items-center gap-2 rounded-full border border-white/60 bg-black/25 px-4 py-3 text-sm font-semibold text-white">
              <Icon name="play" size={16} /> Watch festival teaser
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function CravingSection() {
  const foodCategories = categories.filter((category) => category.isOfficial && category.section === "food" && category.isSelectable).slice(0, 5);
  const sections = [
    { label: "Food", icon: "fork" as const, to: "/food" },
    { label: "Culturals", icon: "star" as const, to: "/culturals" },
    { label: "Games", icon: "sparkle" as const, to: "/games" },
    { label: "Sports", icon: "flame" as const, to: "/sports" },
    { label: "Competitions", icon: "tag" as const, to: "/creo" },
    { label: "More", icon: "grid" as const, to: "/more" },
  ];
  return (
    <section className="py-6 text-[var(--text)] sm:py-12">
      <div className="wrap">
        <SectionTitle
          kicker="The festival at a glance"
          title={<>Explore <span className="italic text-[var(--primary)]">COLOURS ’27</span></>}
        />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
          {sections.map((section) => (
            <Link key={section.label} to={section.to} className="tap flex min-h-24 flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 transition-colors hover:border-[var(--primary)] sm:min-h-28 sm:p-4">
              <Icon name={section.icon} size={20} className="text-[var(--primary)]" />
              <span className="text-xs font-semibold text-[var(--text)] sm:text-sm">{section.label}</span>
            </Link>
          ))}
        </div>
        <div className="mt-12">
        <SectionTitle
          kicker="Find your flavour"
          title={<>Food by <span className="italic text-[var(--primary)]">category</span></>}
          action={
            <Link
              to="/categories"
              className="tap hidden min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--text)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] sm:inline-flex"
            >
              All categories <Icon name="arrow" size={14} className="ml-1" />
            </Link>
          }
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {foodCategories.map((category, index) => (
            <div key={category.id} className={cn("min-w-0", index === 0 && "col-span-2 lg:row-span-2 [&>a]:h-full")}>
              <CategoryTile category={category} index={index} size={index === 0 ? "lg" : "md"} />
            </div>
          ))}
        </div>
        <Link
          to="/categories"
          className="tap mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] text-sm font-bold text-[var(--text)] sm:hidden"
        >
          Browse all food &amp; games <Icon name="arrow" size={15} />
        </Link>
        </div>
      </div>
    </section>
  );
}

function TrendingSection() {
  const featuredDishes = menuItems.filter((item) => item.popular && item.available).slice(0, 8);
  return (
    <section className="overflow-hidden border-y border-[var(--border)] bg-[var(--surface)] py-10 text-[var(--text)] sm:py-16">
      <div className="wrap">
        <SectionTitle
          kicker="The word on campus"
          title={
            <>
              Trending <span className="italic text-[var(--primary)]">right now</span>
            </>
          }
          action={
            <Button to="/stalls?view=dishes" tone="cream" size="sm" iconRight="arrow">
              All dishes
            </Button>
          }
        />
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {featuredDishes.map((dish, index) => {
            const stall = stallById(dish.stallId);
            if (!stall) return null;
            const photo = dish.image || stall.image || [pizza, biryani, momos, chaat][index % 4];
            return (
              <motion.article
                key={dish.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ delay: index * 0.03 }}
                className="card-fest lift group relative w-[74vw] max-w-[17.5rem] shrink-0 snap-start overflow-hidden sm:w-auto sm:max-w-none"
              >
                <Link to={`/stalls/${stall.id}`} className="relative block aspect-[4/4.2] overflow-hidden bg-[var(--surface-2)]">
                  <img
                    src={photo}
                    alt={dish.name}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-[#39231E]/85 via-[#39231E]/15 to-transparent" />
                  <span className="glass-chip absolute left-3 top-3 rounded-full px-3 py-1 text-[0.62rem] font-bold uppercase tracking-wider">
                    Popular pick
                  </span>
                  <FavouriteButton id={`dish:${dish.id}`} label={dish.name} className="absolute right-3 top-3 !size-10" />
                  <span className="absolute bottom-3 left-3 right-3 text-white">
                    <span className="block font-serif text-xl font-bold leading-tight sm:text-2xl">{dish.name}</span>
                    <span className="mt-1 block truncate text-xs text-white/80">{stall.name}</span>
                  </span>
                </Link>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <span className="font-serif text-lg font-bold text-[var(--primary)]">{rupee(dish.price)}</span>
                  <DietMark diet={dish.diet} />
                  <button
                    type="button"
                    onClick={() => addDishToPlan(dish)}
                    aria-label={`Add ${dish.name} to your plan`}
                    className="tap grid size-9 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text)] transition hover:bg-[var(--primary)] hover:text-white"
                  >
                    <Icon name="plus" size={16} />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function StallsSection() {
  const featuredStalls = stalls.filter((stall) => stall.popular && stall.mainCategory === "food" && stall.allocationStatus === "confirmed").slice(0, 3);
  return (
    <section className="bg-[var(--bg)] py-10 text-[var(--text)] sm:py-16">
      <div className="wrap">
        <SectionTitle
          kicker="Meet the makers"
          title={
            <>
              Featured <span className="italic text-[var(--primary)]">Stalls</span>
            </>
          }
          action={
            <Button to="/stalls" tone="burgundy" size="sm" iconRight="arrow">
              All stalls
            </Button>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredStalls.map((stall, index) => (
            <StallCard key={stall.id} stall={stall} delay={index * 40} />
          ))}
        </div>
      </div>
    </section>
  );
}

function OffersAndEvents() {
  const featuredOffers = offers.slice(0, 4);
  const featuredEvents = [...events].sort((a, b) => `${a.dayIso}${a.startTime}`.localeCompare(`${b.dayIso}${b.startTime}`)).slice(0, 4);
  return (
    <section className="border-y border-[var(--border)] bg-[var(--surface-2)] py-10 text-[var(--text)] sm:py-16">
      <div className="wrap relative">
        <SectionTitle
          kicker="A little extra joy"
          title={
            <>
              Today&apos;s <span className="italic text-[var(--primary)]">Special Offers</span>
            </>
          }
          action={
            <Link
              to="/offers"
              className="tap inline-flex min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--text)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
            >
              All offers <Icon name="arrow" size={14} className="ml-1" />
            </Link>
          }
        />
        <RubberBandCarousel
          ariaLabel="Special offers carousel"
          className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4"
        >
          {featuredOffers.map((offer, index) => (
            <div key={offer.id} className="w-[84vw] max-w-[23rem] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <OfferCard offer={offer} delay={index * 40} />
            </div>
          ))}
        </RubberBandCarousel>

        <div className="mt-8 border-t border-[var(--border)] pt-8 sm:mt-14 sm:pt-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[var(--primary)]">More than a meal</p>
              <h3 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">On the festival calendar</h3>
            </div>
            <Button to="/events" tone="white" size="sm" iconRight="arrow">
              All events
            </Button>
          </div>
          <RubberBandCarousel
            ariaLabel="Festival calendar events"
            className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4"
          >
            {featuredEvents.map((item) => {
              const date = new Date(`${item.dayIso}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
              return (
                <Link
                  key={item.id}
                  to={`/events/${encodeURIComponent(item.slug || item.id)}`}
                  className="card-fest lift tap group flex w-[75vw] max-w-[17rem] shrink-0 snap-start flex-col overflow-hidden p-4 sm:w-auto sm:max-w-none sm:p-5"
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={`${item.title} banner`}
                      loading="lazy"
                      decoding="async"
                      className="mb-3 aspect-[16/9] w-full rounded-xl object-cover"
                    />
                  )}
                  <span className="flex items-center justify-between">
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-wide text-[var(--primary)]">
                      {item.section}
                    </span>
                    <Icon name="arrow" size={16} className="text-[var(--text-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--primary)]" />
                  </span>
                  <span className="mt-4 block line-clamp-2 font-serif text-lg font-bold leading-tight text-[var(--text)]">
                    {item.title}
                  </span>
                  <span className="mt-3 flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                    <Icon name="calendar" size={13} className="text-[var(--primary)]" />
                    {date} · {item.startTime}
                  </span>
                </Link>
              );
            })}
          </RubberBandCarousel>
        </div>
      </div>
    </section>
  );
}

function FestivalFinale() {
  const notice = announcements.find((item) => item.pinned);
  return (
    <section className="bg-[var(--bg)] py-10 pb-14 text-[var(--text)] sm:py-16 sm:pb-20">
      <div className="wrap">
        {notice && (
          <Link
            to="/about#auction"
            className="card-fest tap mb-7 flex items-start gap-3 p-4 transition hover:border-[var(--primary)] sm:items-center sm:p-5"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--gold)] text-[#39231E]">
              <Icon name="bell" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.62rem] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">
                Festival update
              </span>
              <span className="mt-0.5 block font-bold leading-snug text-[var(--text)]">{notice.title}</span>
            </span>
            <Icon name="arrow" size={16} className="mt-1 shrink-0 text-[var(--primary)] sm:mt-0" />
          </Link>
        )}

        <div className="relative overflow-hidden rounded-2xl bg-[var(--primary)] px-6 py-7 text-white sm:px-10 sm:py-11">
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-white/75">COLOURS AI</p>
              <h2 className="mt-1.5 font-serif text-2xl font-bold leading-tight sm:text-4xl">Your Festival Crew</h2>
              <p className="mt-2 max-w-xl text-xs text-white/80 sm:text-sm">
                Get instant answers, dish picks, stall directions, and a custom day itinerary powered by live festival data.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-white/25 bg-white/10 px-4 py-2">
              <span className={cn("size-2.5 rounded-full ring-4 ring-white/15", aiConnected ? "bg-emerald-300" : "bg-[#F5B942]")} />
              <span className="text-xs font-bold">{aiConnected ? "Gemini AI Live" : "Explore with COLOURS AI"}</span>
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-3 lg:grid-cols-4">
            {AGENTS.map((agent) => (
              <Link
                key={agent.id}
                to={`/ai?agent=${agent.id}`}
                className="tap group rounded-xl border border-white/25 bg-white/10 p-3.5 transition hover:bg-white/15 sm:p-4"
              >
                <span className="grid size-9 place-items-center rounded-lg bg-white/15 text-white sm:size-10">
                  <Icon name={agent.icon} size={17} />
                </span>
                <p className="mt-2.5 font-serif text-base font-bold text-white sm:text-lg">{agent.name.replace(" Agent", "")}</p>
                <p className="mt-1 line-clamp-2 text-[11px] text-white/75 sm:text-xs">{agent.blurb}</p>
              </Link>
            ))}
          </div>
        </div>

        <SampleNotice className="mt-6" />
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <HomeHero />
      <CravingSection />
      <TrendingSection />
      <StallsSection />
      <OffersAndEvents />
      <FestivalFinale />
    </>
  );
}
