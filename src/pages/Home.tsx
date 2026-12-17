import { useEffect, useState, type FormEvent } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import hero from "@/assets/hero.jpg";
import biryani from "@/assets/food/biryani.jpg";
import pizza from "@/assets/food/pizza.jpg";
import momos from "@/assets/food/momos.jpg";
import chaat from "@/assets/food/chaat.jpg";
import dosa from "@/assets/food/dosa.jpg";
import desserts from "@/assets/food/desserts.jpg";
import adityaLogo from "@/assets/aditya-logo.png";
import { categories, menuItems, offers, rupee, stallById, stalls } from "@/data";
import { Link, navigate } from "@/lib/router";
import { AGENTS, aiConnected } from "@/services/agents";
import { CategoryTile, FavouriteButton, OfferCard, StallCard, addDishToPlan } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { AnimatedCounter, Reveal } from "@/components/ui/glass";
import { BrushDivider, Button, DietMark, SampleNotice, SectionHeading } from "@/components/ui/primitives";
import { InstallAppButton } from "@/components/pwa/PWAUI";
import { cn } from "@/utils/cn";

function Hero({ isDesktop }: { isDesktop: boolean }) {
  const [q, setQ] = useState("");
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 600], [0, 44]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/stalls?q=${encodeURIComponent(q.trim())}` : "/stalls");
  };

  const videoSrc = isDesktop ? "/media/welcome-web.mp4" : "/media/welcome-mobile.mp4";

  return (
    <section className="relative isolate overflow-hidden bg-[#17151B] text-white">
      <motion.video
        key={videoSrc}
        src={videoSrc}
        poster={hero}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        style={{ y: parallaxY }}
        onEnded={(e) => {
          e.currentTarget.currentTime = 0;
          void e.currentTarget.play().catch(() => {});
        }}
        className="pointer-events-none absolute -top-6 inset-x-0 bottom-0 -z-20 size-full scale-[1.06] object-cover brightness-95 saturate-115"
      />
      {/* Subtle dark gradient only where needed for crisp text legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#17151B]/85 via-[#17151B]/45 to-black/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#17151B]/75 via-transparent to-black/30"
      />

      <div className="wrap relative grid items-center gap-8 pb-12 pt-7 sm:gap-10 sm:pb-16 sm:pt-12 lg:grid-cols-[1.08fr_0.92fr]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="min-w-0"
        >
          <div className="mb-3.5 inline-flex flex-wrap items-center gap-2.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur-md sm:mb-4 sm:gap-3">
            <img src={adityaLogo} alt="Aditya University" className="h-6 w-auto object-contain sm:h-7" />
            <span className="h-3.5 w-px bg-white/30 sm:h-4" />
            <p className="text-[11px] font-bold tracking-wide text-[#FFF8E9]/95 sm:text-xs">
              Jan 7–9, 2027 · Surampalem
            </p>
          </div>

          <h1 className="display-bold text-[2.2rem] leading-[0.95] min-[390px]:text-[2.6rem] sm:text-5xl lg:text-[4.1rem]">
            <span className="block text-white drop-shadow-sm">TASTE THE</span>
            <span className="block bg-gradient-to-r from-[#FFC928] via-[#FF8A25] to-[#F0449B] bg-clip-text text-transparent drop-shadow-sm">
              FESTIVAL.
            </span>
            <span className="mt-1.5 block text-xl tracking-wide text-white/90 sm:text-3xl">
              FEEL THE FLAVOUR.
            </span>
          </h1>

          <p className="mt-3.5 max-w-lg text-sm leading-relaxed text-[#FFF8E9]/90 sm:mt-4 sm:text-base">
            Three days. <span className="font-bold text-[#FFC928]">{stalls.length} vibrant food &amp; game stalls</span>, live events and campus energy at Aditya University.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3">
            <Button to="/stalls" tone="tomato" size="md" iconRight="arrow" className="sm:min-h-12 sm:px-6 sm:text-base">
              Explore Stalls
            </Button>
            <Button to="/map" tone="mustard" size="md" icon="map" className="sm:min-h-12 sm:px-6 sm:text-base">
              Ground Map
            </Button>
            <InstallAppButton variant="hero" />
          </div>

          <form onSubmit={submit} role="search" className="glass-dark mt-5 flex max-w-md items-center gap-2 rounded-full p-1.5 sm:mt-6">
            <label className="sr-only" htmlFor="home-q">
              Search dishes and stalls
            </label>
            <Icon name="search" size={16} className="ml-3 shrink-0 text-[#FFC928]" />
            <input
              id="home-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search pizza, biryani, momos…"
              className="min-h-9 min-w-0 flex-1 bg-transparent px-1.5 text-sm font-medium text-white placeholder:text-[#FFF8E9]/65 focus:outline-none sm:min-h-10"
            />
            <Link
              to="/stalls"
              aria-label="Open category filters"
              className="tap grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#F0449B] to-[#E94336] text-white shadow-sm"
            >
              <Icon name="sliders" size={15} />
            </Link>
            <button
              type="submit"
              className="tap shrink-0 rounded-full bg-[#FFC928] px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[#17151B] shadow-sm transition hover:bg-[#ffd44d]"
            >
              Find
            </button>
          </form>
        </motion.div>

        {/* Rich Multi-Food Composition */}
        <div className="relative mx-auto w-full max-w-[26rem] sm:max-w-[30rem] lg:max-w-none">
          <div className="relative overflow-hidden rounded-3xl border-2 border-white/35 bg-[#17151B]/60 shadow-[0_24px_55px_-18px_rgba(0,0,0,0.65)] sm:rounded-[2rem] sm:border-4">
            <img
              src={pizza}
              alt="Wood-fired pizza and street food specials at COLOURS 2027"
              className="aspect-[16/10] w-full object-cover sm:aspect-[16/11]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 sm:bottom-4 sm:left-4 sm:right-20 sm:gap-3">
              <div className="glass-dark rounded-2xl px-3.5 py-2">
                <p className="text-[0.6rem] font-bold uppercase tracking-wider text-[#FFC928] sm:text-[0.65rem]">Live Street Kitchens</p>
                <p className="font-display text-sm uppercase text-white sm:text-lg">{stalls.length} Stalls · {offers.length} Combos</p>
              </div>
              <span className="shrink-0 rounded-full bg-gradient-to-r from-[#FF8A25] to-[#F0449B] px-3.5 py-1.5 text-[11px] font-extrabold uppercase text-white shadow-md sm:text-xs">
                Jan 7–9
              </span>
            </div>
          </div>

          {/* Floating companion food circles positioned clear of card text */}
          <div className="animate-float absolute -left-4 -top-5 hidden size-20 overflow-hidden rounded-full border-4 border-[#FFF8E9] shadow-xl md:block lg:size-22">
            <img src={biryani} alt="Dum biryani" className="size-full object-cover" />
          </div>
          <div className="animate-float absolute -bottom-5 -right-3 hidden size-20 overflow-hidden rounded-full border-4 border-[#FFC928] shadow-xl md:block lg:size-22" style={{ animationDelay: "1.4s" }}>
            <img src={momos} alt="Steamed momos" className="size-full object-cover" />
          </div>
        </div>
      </div>

      <BrushDivider fill="#FFF8E9" className="-mt-4" />
    </section>
  );
}

function FoodShowcaseBand() {
  const trending = menuItems.filter((m) => m.popular).slice(0, 6);
  const showcase = [
    { img: pizza, title: "Wood-Fired Pizza", tag: "Stone Oven", to: "/stalls?cat=fast-food" },
    { img: biryani, title: "Copper Handi Biryani", tag: "Slow Dum", to: "/stalls?cat=biryani" },
    { img: momos, title: "Himalayan Momos", tag: "Steamed & Crispy", to: "/stalls?cat=momos" },
  ];

  return (
    <section className="relative overflow-hidden bg-[#FFF8E9] py-10 text-[#17151B] sm:py-16" aria-labelledby="showcase-h">
      <div className="wrap">
        {/* Animated Festival Statistics Counters */}
        <Reveal>
          <div className="glass-white mb-10 grid grid-cols-2 gap-3 rounded-3xl p-4 sm:grid-cols-4 sm:p-5">
            <div className="rounded-2xl bg-[#FFF8E9] p-3 text-center">
              <div className="font-display text-2xl text-[#65152D] sm:text-3xl">
                <AnimatedCounter value={stalls.length} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6F687A]">Total Stall Slots</div>
            </div>
            <div className="rounded-2xl bg-[#FFF8E9] p-3 text-center">
              <div className="font-display text-2xl text-[#FF8A25] sm:text-3xl">
                <AnimatedCounter value={45} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6F687A]">Food Categories</div>
            </div>
            <div className="rounded-2xl bg-[#FFF8E9] p-3 text-center">
              <div className="font-display text-2xl text-[#4263EB] sm:text-3xl">
                <AnimatedCounter value={25} />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6F687A]">Game Arenas</div>
            </div>
            <div className="rounded-2xl bg-[#FFF8E9] p-3 text-center">
              <div className="font-display text-2xl text-[#F0449B] sm:text-3xl">
                <AnimatedCounter value={50000} suffix="+" />
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6F687A]">Expected Aspirants</div>
            </div>
          </div>
        </Reveal>

        {/* Trending Now Carousel inspired by vibrant Gen-Z Food Strip */}
        <Reveal delayMs={60}>
          <div className="mb-12">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#FF8A25] to-[#E94336] text-white shadow-sm">
                  <Icon name="flame" size={16} />
                </span>
                <h2 className="display-bold text-2xl text-[#17151B] sm:text-3xl">
                  TRENDING <span className="text-[#E94336]">NOW</span>
                </h2>
              </div>
              <Button to="/stalls?view=dishes" tone="white" size="sm" iconRight="arrow">
                View All
              </Button>
            </div>
            <div className="-mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-6">
              {trending.map((dish, idx) => {
                const st = stallById(dish.stallId);
                if (!st) return null;
                const photo = dish.image || st.image || biryani;
                return (
                  <motion.div
                    key={dish.id}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ delay: idx * 0.04, duration: 0.35 }}
                    className="group lift relative w-[12.5rem] shrink-0 overflow-hidden rounded-3xl bg-[#17151B] text-white shadow-lg sm:w-auto"
                  >
                    <Link to={`/stalls/${st.id}`} className="block aspect-[4/3] overflow-hidden">
                      <img
                        src={photo}
                        alt={dish.name}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-108"
                      />
                    </Link>
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-gradient-to-r from-[#E94336] to-[#F0449B] px-2 py-0.5 text-[10px] font-extrabold text-white shadow">
                      Trending
                    </span>
                    <FavouriteButton id={`dish:${dish.id}`} label={dish.name} className="absolute right-2.5 top-2.5 !size-7" />
                    <div className="p-3">
                      <Link to={`/stalls/${st.id}`} className="block truncate text-xs font-extrabold text-white hover:text-[#FFC928]">
                        {dish.name}
                      </Link>
                      <p className="mt-0.5 truncate text-[10px] text-[#FFF8E9]/70">{st.name}</p>
                      <div className="mt-2 flex items-center justify-between gap-1.5">
                        <span className="text-sm font-black text-[#FFC928]">{rupee(dish.price)}</span>
                        <DietMark diet={dish.diet} />
                        <button
                          type="button"
                          onClick={() => addDishToPlan(dish)}
                          aria-label={`Add ${dish.name} to plan`}
                          className="tap grid size-7 place-items-center rounded-full bg-white/15 text-white hover:bg-[#FFC928] hover:text-[#17151B]"
                        >
                          <Icon name="plus" size={13} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </Reveal>

        <div className="text-center">
          <p className="eyebrow text-[#E94336]">Fresh from the live counters</p>
          <h2 id="showcase-h" className="display-bold mt-1 text-3xl text-[#17151B] sm:text-5xl">
            FRESH, HOT &amp; <span className="text-[#65152D]">UNFORGETTABLE</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#6F687A] sm:text-base">
            Hand-stretched wood-fired pizzas, copper-handi dum biryanis, sizzling street chaat and kulhad chai cooked fresh all evening.
          </p>
          <Button to="/stalls?view=dishes" tone="tomato" size="md" className="mt-6" iconRight="arrow">
            Explore Full Menu
          </Button>
        </div>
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
  const featuredCats = categories.filter((c) => c.isOfficial && c.isSelectable).slice(0, 8);
  const festivalSections = [
    { label: "Fete – Food Stalls", meta: "45 Categories", to: "/food", tone: "bg-[#D94332] text-white" },
    { label: "Fete – Game Stalls", meta: "25 Approved Games", to: "/games", tone: "bg-[#7C3AED] text-white" },
    { label: "Sports", meta: "23 Athletics & Team", to: "/sports", tone: "bg-[#F28C28] text-white" },
    { label: "Culturals", meta: "5 Stage Showcases", to: "/culturals", tone: "bg-[#9E2424] text-white" },
    { label: "Creo", meta: "9 Creative Contests", to: "/creo", tone: "bg-[#F5B82E] text-[#241A16]" },
  ];
  return (
    <section className="bg-white py-14 text-[#241A16] sm:py-18" aria-labelledby="cat-h">
      <div className="wrap">
        <div className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {festivalSections.map((sec) => (
            <Link
              key={sec.to}
              to={sec.to}
              className={cn("rounded-2xl p-4 shadow-sm transition hover:-translate-y-0.5", sec.tone)}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-85">{sec.meta}</p>
              <h3 className="mt-1 font-display text-lg uppercase leading-tight">{sec.label}</h3>
            </Link>
          ))}
        </div>

        <SectionHeading
          eyebrow="45 Food & 25 Game Auction Categories"
          title={<span id="cat-h">Explore Official Categories</span>}
          action={
            <Button to="/categories" tone="tomato" size="sm" iconRight="arrow" className="hidden sm:inline-flex">
              All 70 categories
            </Button>
          }
        />
        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-4">
          {featuredCats.map((c, i) => (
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
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#9E2424] p-5 min-[400px]:flex-row min-[400px]:items-center">
              <div className="min-w-0">
                <h3 className="font-display text-xl uppercase">Build Your Night Plan</h3>
                <p className="mt-1 text-xs text-[#FFF6DE]/80">Set your budget and line up dishes on a timeline.</p>
              </div>
              <Button to="/plan" tone="mustard" size="sm" iconRight="arrow" className="shrink-0">
                My Plan
              </Button>
            </div>
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#241A16] p-5 min-[400px]:flex-row min-[400px]:items-center">
              <div className="min-w-0">
                <h3 className="font-display text-xl uppercase">Interactive Ground Map</h3>
                <p className="mt-1 text-xs text-[#FFF6DE]/80">Tap any stall for walking routes from Main Entrance.</p>
              </div>
              <Button to="/map" tone="orange" size="sm" icon="map" className="shrink-0">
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
      <Hero isDesktop={isDesktop} />
      <FoodShowcaseBand />
      <CategoriesSection />
      <OffersSection />
      <FeaturedStallsAndAI />
    </>
  );
}
