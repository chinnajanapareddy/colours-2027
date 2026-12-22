import { useEffect, useState } from "react";
import hero from "@/assets/hero.jpg";
import pizza from "@/assets/food/pizza.jpg";
import adityaLogo from "@/assets/aditya-logo.png";
import { festival, offers, stalls } from "@/data";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/primitives";

export default function Welcome() {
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

  const videoSrc = isDesktop ? "/media/welcome-web.mp4" : "/media/welcome-mobile.mp4";

  return (
    <section className="relative isolate flex min-h-[calc(100dvh-4rem)] flex-col justify-between overflow-hidden bg-[#1A0E0B] text-white">
      <video
        key={videoSrc}
        src={videoSrc}
        poster={hero}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        onEnded={(e) => {
          e.currentTarget.currentTime = 0;
          void e.currentTarget.play().catch(() => {});
        }}
        className="pointer-events-none absolute inset-0 -z-20 size-full object-cover brightness-95 saturate-110"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#1A0E0B]/80 via-[#1A0E0B]/40 to-black/15" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#1A0E0B]/75 via-transparent to-black/30" />

      <div className="wrap relative my-auto grid items-center gap-8 py-10 sm:gap-10 sm:py-16 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0 animate-rise">
          <div className="mb-5 flex flex-wrap items-center gap-3 sm:mb-6 sm:gap-4">
            <img src={adityaLogo} alt="Aditya University" className="h-10 w-auto object-contain sm:h-12" />
            <span className="hidden h-7 w-px bg-white/25 sm:block" />
            <div>
              <p className="eyebrow text-[var(--gold)]">Aditya University Food Festival</p>
              <p className="font-display text-lg uppercase tracking-wide sm:text-xl">
                COLOURS <span className="text-[var(--gold)]">’27</span>
              </p>
            </div>
          </div>

          <h1 className="display-bold text-[2.2rem] leading-[0.96] min-[390px]:text-4xl text-white sm:text-6xl lg:text-7xl">
            <span className="text-[var(--gold)]">TASTE THE FESTIVAL.</span>
            <br />
            FEEL THE FLAVOUR.
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#FFF6DE]/90 sm:mt-5 sm:text-lg">
            Three days. Endless flavours. One unforgettable street food festival at {festival.venue}.
          </p>

          <div className="mt-5 flex flex-wrap gap-4 text-xs font-medium text-[#FFF6DE] sm:mt-6 sm:gap-6 sm:text-sm">
            <span className="flex items-center gap-2">
              <Icon name="calendar" size={16} className="text-[var(--gold)]" /> {festival.dates}
            </span>
            <span className="flex items-center gap-2">
              <Icon name="pin" size={16} className="text-[var(--orange)]" /> Surampalem Campus
            </span>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3">
            <Button to="/stalls" tone="tomato" size="md" iconRight="arrow" className="sm:min-h-12 sm:px-6 sm:text-base">
              Explore Stalls
            </Button>
            <Button to="/" tone="mustard" size="md" icon="compass" className="sm:min-h-12 sm:px-6 sm:text-base">
              Enter Festival Home
            </Button>
          </div>
        </div>

        <div className="relative mx-auto hidden max-w-md lg:block">
          <div className="relative aspect-square overflow-hidden rounded-full border-4 border-[#F5B82E] p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.75)]">
            <img src={pizza} alt="Wood-fired festival pizza" className="size-full rounded-full object-cover" />
          </div>
          <div className="absolute -bottom-3 -left-4 grid size-32 place-items-center rounded-full border-4 border-[#FFF6DE] bg-[#F28C28] p-3 text-center text-white shadow-2xl">
            <div>
              <p className="font-display text-2xl leading-none">3 DAYS</p>
              <p className="mt-1 text-xs font-bold">{stalls.length}+ Stalls</p>
              <p className="text-[11px] opacity-90">{offers.length} Offers</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
