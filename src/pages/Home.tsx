import { useEffect, useState, type FormEvent } from "react";
import hero from "@/assets/hero.jpg";
import biryani from "@/assets/food/biryani.jpg";
import pizza from "@/assets/food/pizza.jpg";
import momos from "@/assets/food/momos.jpg";
import chaat from "@/assets/food/chaat.jpg";
import dosa from "@/assets/food/dosa.jpg";
import desserts from "@/assets/food/desserts.jpg";
import adityaLogo from "@/assets/aditya-logo.png";
import { categories, festival, menuItems, offers, rupee, stallById, stalls } from "@/data";
import { Link, navigate } from "@/lib/router";
import { AGENTS, aiConnected } from "@/services/agents";
import { CategoryTile, OfferCard, StallCard, addDishToPlan } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { BrushDivider, Button, SampleNotice, SectionHeading } from "@/components/ui/primitives";
import { InstallAppButton } from "@/components/pwa/PWAUI";
import { cn } from "@/utils/cn";

function Hero({ onTrailer }: { onTrailer: () => void }) {
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/stalls?q=${encodeURIComponent(q.trim())}` : "/stalls");
  };

  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#641919] via-[#9E2424] to-[#641919] text-white">
      <img
        src={hero}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 -z-20 size-full object-cover opacity-20 mix-blend-multiply"
      />
      <div className="pointer-events-none absolute -left-24 top-10 -z-10 size-80 rounded-full bg-[#F28C28]/15 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 -z-10 size-96 rounded-full bg-[#F5B82E]/10 blur-3xl" />

      <div className="wrap relative grid items-center gap-10 pb-14 pt-8 sm:pb-20 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="animate-rise">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <img src={adityaLogo} alt="Aditya University" className="h-10 w-auto object-contain sm:h-11" />
            <span className="h-5 w-px bg-white/25" />
            <p className="font-serif-accent text-sm italic text-[#FFF6DE]/90 sm:text-base">
              January 7–9, 2027 · Surampalem
            </p>
          </div>

          <h1 className="display-bold text-[2.65rem] leading-[0.95] sm:text-6xl lg:text-[4.35rem]">
            <span className="block text-[#F5B82E]">TASTE THE FESTIVAL.</span>
            <span className="mt-1 block text-white">FEEL THE FLAVOUR.</span>
          </h1>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-[#FFF6DE]/90 sm:text-lg">
            Three days. Endless flavours. One unforgettable food festival across {stalls.length}+ vibrant street food kitchens at Aditya University.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button to="/stalls" tone="tomato" size="lg" iconRight="arrow">
              Explore Stalls
            </Button>
            <Button to="/map" tone="mustard" size="lg" icon="map">
              Ground Map
            </Button>
            <InstallAppButton variant="hero" />
            <Button tone="ghost" size="lg" icon="play" onClick={onTrailer}>
              Watch Film
            </Button>
          </div>

          <form onSubmit={submit} role="search" className="mt-6 flex max-w-md items-center gap-2 rounded-2xl bg-white/95 p-1.5 shadow-xl">
            <label className="sr-only" htmlFor="home-q">
              Search dishes and stalls
            </label>
            <Icon name="search" size={17} className="ml-3 shrink-0 text-[#78665A]" />
            <input
              id="home-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search pizza, biryani, momos, chai…"
              className="min-h-10 flex-1 bg-transparent px-2 text-sm font-medium text-[#241A16] placeholder:text-[#78665A]/70 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#D94332] px-4 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#9E2424]"
            >
              Find
            </button>
          </form>
        </div>

        {/* Rich Multi-Food Composition (Matches Reference Hero) */}
        <div className="relative mx-auto w-full max-w-[30rem] lg:max-w-none">
          <div className="relative overflow-hidden rounded-[2rem] border-4 border-[#FFF6DE]/20 bg-[#641919] shadow-[0_32px_70px_-18px_rgba(0,0,0,0.65)]">
            <img
              src={pizza}
              alt="Wood-fired pizza and street food specials at COLOURS 2027"
              className="aspect-[16/11] w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#241A16]/70 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
              <div className="rounded-2xl bg-[#241A16]/85 px-3.5 py-2 backdrop-blur-md">
                <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#F5B82E]">Live Street Kitchens</p>
                <p className="font-display text-lg uppercase text-white">{stalls.length}+ Stalls · {offers.length} Combos</p>
              </div>
              <span className="rounded-full bg-[#F28C28] px-3.5 py-1.5 text-xs font-extrabold uppercase text-white shadow-lg">
                Jan 7–9
              </span>
            </div>
          </div>

          {/* Floating companion food circles */}
          <div className="animate-float absolute -bottom-6 -left-3 hidden size-28 overflow-hidden rounded-full border-4 border-[#FFF6DE] shadow-2xl sm:block">
            <img src={biryani} alt="Dum biryani" className="size-full object-cover" />
          </div>
          <div className="animate-float absolute -right-3 -top-5 hidden size-24 overflow-hidden rounded-full border-4 border-[#F5B82E] shadow-2xl sm:block" style={{ animationDelay: "1.4s" }}>
            <img src={momos} alt="Steamed momos" className="size-full object-cover" />
          </div>
        </div>
      </div>

      <BrushDivider fill="#FFF6DE" className="-mt-4" />
    </section>
  );
}

function FoodShowcaseBand() {
  const showcase = [
    { img: pizza, title: "Wood-Fired Pizza", tag: "Stone Oven", to: "/stalls?cat=fast-food" },
    { img: biryani, title: "Copper Handi Biryani", tag: "Slow Dum", to: "/stalls?cat=biryani" },
    { img: momos, title: "Himalayan Momos", tag: "Steamed & Crispy", to: "/stalls?cat=momos" },
  ];

  return (
    <section className="relative overflow-hidden bg-[#FFF6DE] py-12 text-[#241A16] sm:py-18" aria-labelledby="showcase-h">
      <div className="wrap text-center">
        <p className="eyebrow text-[#D94332]">Fresh from the live counters</p>
        <h2 id="showcase-h" className="display-bold mt-1 text-3xl text-[#241A16] sm:text-5xl">
          FRESH, HOT &amp; <span className="text-[#9E2424]">UNFORGETTABLE</span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-[#78665A] sm:text-base">
          Hand-stretched wood-fired pizzas, copper-handi dum biryanis, sizzling street chaat and kulhad chai cooked fresh all evening.
        </p>
        <Button to="/stalls?view=dishes" tone="tomato" size="md" className="mt-6" iconRight="arrow">
          Explore Full Menu
        </Button>
      </div>

      {/* Vibrant Orange Brush Splash Band (Matches Middle of Reference) */}
      <div className="relative mt-10 py-8 sm:py-12">
        <div
          className="pointer-events-none absolute inset-x-0 top-1/2 -z-0 h-44 -translate-y-1/2 -rotate-1 bg-[#F28C28] opacity-95 shadow-inner sm:h-52"
          aria-hidden="true"
        />
        <div className="wrap relative z-10 grid gap-5 sm:grid-cols-3">
          {showcase.map((item, i) => (
            <Link
              key={item.title}
              to={item.to}
              style={{ animationDelay: `${i * 80}ms` }}
              className="group relative overflow-hidden rounded-[2rem] border-4 border-white bg-white shadow-[0_24px_45px_-16px_rgba(36,26,22,0.4)] transition duration-300 hover:-translate-y-2"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <img src={item.img} alt={item.title} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </div>
              <div className="flex items-center justify-between p-4">
                <div>
                  <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#F28C28]">{item.tag}</p>
                  <h3 className="font-display text-lg uppercase text-[#241A16]">{item.title}</h3>
                </div>
                <span className="grid size-9 place-items-center rounded-full bg-[#D94332] text-white transition group-hover:bg-[#9E2424]">
                  <Icon name="arrow" size={15} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* 4-Card Circular-Photo Popular Picks Row (Matches Bottom of Reference) */}
      <div className="wrap mt-10 sm:mt-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-[#D94332]">Crowd favourites</p>
            <h3 className="display-bold text-2xl text-[#241A16] sm:text-3xl">Popular Festival Dishes</h3>
          </div>
          <Link to="/stalls?view=dishes" className="text-sm font-bold text-[#9E2424] hover:underline">
            View all dishes →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {menuItems
            .filter((m) => m.popular && m.available)
            .slice(0, 4)
            .map((m) => {
              const st = stallById(m.stallId);
              const photo = m.image || st?.image || chaat;
              return (
                <div key={m.id} className="card-fest lift flex flex-col items-center p-4 text-center sm:p-5">
                  <Link to={`/stalls/${m.stallId}`} className="size-24 overflow-hidden rounded-full border-4 border-[#FFF6DE] shadow-md sm:size-28">
                    <img src={photo} alt={m.name} loading="lazy" className="size-full object-cover transition-transform duration-500 hover:scale-110" />
                  </Link>
                  <h4 className="mt-3 font-display text-sm uppercase leading-tight text-[#241A16] sm:text-base">{m.name}</h4>
                  <p className="mt-1 line-clamp-1 text-xs text-[#78665A]">{st?.name}</p>
                  <div className="mt-3 flex w-full items-center justify-between border-t border-[#241A16]/10 pt-3">
                    <span className="font-display text-lg text-[#9E2424]">{rupee(m.price)}</span>
                    <button
                      type="button"
                      onClick={() => addDishToPlan(m)}
                      aria-label={`Add ${m.name} to my plan`}
                      className="tap grid size-8 place-items-center rounded-full bg-[#F5B82E] text-[#241A16] hover:bg-[#F28C28] hover:text-white"
                    >
                      <Icon name="plus" size={15} stroke={2.8} />
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </section>
  );
}

function CategoriesSection() {
  return (
    <section className="bg-white py-14 text-[#241A16] sm:py-18" aria-labelledby="cat-h">
      <div className="wrap">
        <SectionHeading
          eyebrow="Eight culinary zones"
          title={<span id="cat-h">Explore by Cuisine</span>}
          action={
            <Button to="/categories" tone="tomato" size="sm" iconRight="arrow" className="hidden sm:inline-flex">
              All categories
            </Button>
          }
        />
        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-4">
          {categories.map((c, i) => (
            <CategoryTile key={c.id} category={c} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function OffersSection() {
  const list = offers.slice(0, 3);
  return (
    <section className="relative bg-[#9E2424] text-white" aria-labelledby="offers-h">
      <BrushDivider fill="#FFFFFF" flip className="-mb-1" />
      <div className="wrap py-12 sm:py-16">
        <SectionHeading
          tone="cream"
          eyebrow="Hot festival deals"
          title={<span id="offers-h">Special Combos &amp; Offers</span>}
          action={
            <Button to="/offers" tone="mustard" size="sm" iconRight="arrow" className="hidden sm:inline-flex">
              All {offers.length} offers
            </Button>
          }
        />
        <div className="grid gap-5 md:grid-cols-3">
          {list.map((o, i) => (
            <OfferCard key={o.id} offer={o} delay={i * 60} />
          ))}
        </div>
        <Button to="/offers" tone="mustard" iconRight="arrow" block className="mt-6 sm:hidden">
          See all {offers.length} offers
        </Button>
      </div>
      <BrushDivider fill="#FFF6DE" className="-mt-1" />
    </section>
  );
}

function FeaturedStallsAndAI() {
  const trending = stalls.filter((s) => s.popular).slice(0, 6);
  return (
    <section className="bg-[#FFF6DE] py-14 text-[#241A16] sm:py-18">
      <div className="wrap">
        <SectionHeading
          eyebrow="Top campus kitchens"
          title="Trending Food Stalls"
          action={
            <Button to="/stalls" tone="crimson" size="sm" iconRight="arrow" className="hidden sm:inline-flex">
              All {stalls.length} stalls
            </Button>
          }
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {trending.map((s, i) => (
            <StallCard key={s.id} stall={s} delay={i * 45} />
          ))}
        </div>

        {/* AI Concierge Strip */}
        <div className="mt-16 rounded-[2rem] bg-[#641919] p-6 text-white shadow-xl sm:p-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-[#F5B82E]">Smart Discovery</p>
              <h2 className="display-bold mt-1 text-3xl text-white sm:text-5xl">Ask COLOURS AI</h2>
              <p className="mt-2 max-w-xl text-sm text-[#FFF6DE]/80">
                Four specialised festival agents for dish recommendations, ground map routes and personalised tasting itineraries.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold">
              <span className={cn("size-2 rounded-full", aiConnected ? "bg-[#F5B82E]" : "bg-[#F28C28]")} />
              {aiConnected ? "Multi-agent backend live" : "Interface ready"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {AGENTS.map((a) => (
              <Link key={a.id} to={`/ai?agent=${a.id}`} className="group rounded-2xl bg-white p-5 text-[#241A16] transition hover:-translate-y-1">
                <span className={cn("mb-3 grid size-11 place-items-center rounded-xl", a.colour, a.text)}>
                  <Icon name={a.icon} size={20} />
                </span>
                <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#F28C28]">{a.tagline}</p>
                <h3 className="mt-1 font-display text-lg uppercase leading-tight">{a.name}</h3>
                <p className="mt-1.5 text-xs text-[#78665A]">{a.blurb}</p>
              </Link>
            ))}
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-2">
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#9E2424] p-5">
              <div>
                <h3 className="font-display text-xl uppercase">Build Your Night Plan</h3>
                <p className="mt-1 text-xs text-[#FFF6DE]/80">Set your budget and line up dishes on a timeline.</p>
              </div>
              <Button to="/plan" tone="mustard" size="sm" iconRight="arrow">
                My Plan
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#241A16] p-5">
              <div>
                <h3 className="font-display text-xl uppercase">Interactive Ground Map</h3>
                <p className="mt-1 text-xs text-[#FFF6DE]/80">Tap any stall for walking routes from Main Entrance.</p>
              </div>
              <Button to="/map" tone="orange" size="sm" icon="map">
                Open Map
              </Button>
            </div>
          </div>
        </div>

        <SampleNotice className="mt-8" />
      </div>
    </section>
  );
}

export default function Home() {
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Keep reference to dosa & desserts in build cleanly
  void dosa;
  void desserts;

  return (
    <>
      <Hero onTrailer={() => setTrailerOpen(true)} />
      <FoodShowcaseBand />
      <CategoriesSection />
      <OffersSection />
      <FeaturedStallsAndAI />

      {trailerOpen && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/85 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="COLOURS 2027 Welcome Video">
          <div className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-[#641919] p-5 text-white shadow-2xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src={adityaLogo} alt="Aditya University" className="h-9 w-auto object-contain" />
                <div>
                  <p className="eyebrow text-[#F5B82E]">Official Welcome Film</p>
                  <h3 className="font-display text-xl uppercase sm:text-2xl">COLOURS ’27 Food Festival</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Close trailer"
                className="grid size-10 place-items-center rounded-xl border border-white/20 hover:bg-white/10"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="mt-4 overflow-hidden rounded-2xl border border-white/15 bg-black">
              <video
                src={isDesktop ? "/media/welcome-web.mp4" : "/media/welcome-mobile.mp4"}
                poster={hero}
                controls
                autoPlay
                playsInline
                className={isDesktop ? "aspect-video w-full object-cover" : "mx-auto aspect-[9/16] max-h-[65dvh] w-auto object-cover"}
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#FFF6DE]/80">January 7–9, 2027 · {festival.venue}</p>
              <div className="flex gap-2.5">
                <Button to="/welcome" tone="mustard" size="sm" onClick={() => setTrailerOpen(false)}>
                  Welcome Page
                </Button>
                <Button to="/stalls" tone="tomato" size="sm" onClick={() => setTrailerOpen(false)}>
                  Browse Stalls
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
