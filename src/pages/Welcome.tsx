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
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const videoSrc = isDesktop ? "/media/welcome-web.mp4" : "/media/welcome-mobile.mp4";

  return (
    <section className="relative isolate flex min-h-[calc(100dvh-4rem)] flex-col justify-between overflow-hidden bg-[#641919] text-white">
      <video
        key={videoSrc}
        src={videoSrc}
        poster={hero}
        autoPlay
        loop
        muted={muted}
        playsInline
        className="absolute inset-0 -z-20 size-full object-cover opacity-75"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#641919]/85 via-[#9E2424]/55 to-[#241A16]/90" />

      <div className="wrap relative my-auto grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="animate-rise">
          <div className="mb-6 flex flex-wrap items-center gap-4">
            <img src={adityaLogo} alt="Aditya University" className="h-12 w-auto object-contain sm:h-14" />
            <span className="hidden h-8 w-px bg-white/25 sm:block" />
            <div>
              <p className="eyebrow text-[#F5B82E]">Aditya University Food Festival</p>
              <p className="font-display text-xl uppercase tracking-wide">
                COLOURS <span className="text-[#F5B82E]">’27</span>
              </p>
            </div>
          </div>

          <h1 className="display-bold text-4xl text-white sm:text-6xl lg:text-7xl">
            <span className="text-[#F5B82E]">TASTE THE FESTIVAL.</span>
            <br />
            FEEL THE FLAVOUR.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#FFF6DE]/90 sm:text-lg">
            Three days. Endless flavours. One unforgettable street food festival at {festival.venue}.
          </p>

          <div className="mt-6 flex flex-wrap gap-6 text-sm font-medium text-[#FFF6DE]">
            <span className="flex items-center gap-2">
              <Icon name="calendar" size={16} className="text-[#F5B82E]" /> {festival.dates}
            </span>
            <span className="flex items-center gap-2">
              <Icon name="pin" size={16} className="text-[#F28C28]" /> Surampalem Campus
            </span>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button to="/stalls" tone="tomato" size="lg" iconRight="arrow">
              Explore Stalls
            </Button>
            <Button to="/" tone="mustard" size="lg" icon="compass">
              Enter Festival Home
            </Button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-[#241A16]/70 px-4 text-xs font-bold uppercase tracking-wider text-[#FFF6DE] backdrop-blur transition hover:border-[#F5B82E]"
            >
              {muted ? "Unmute Video" : "Mute Video"}
            </button>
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
