import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { STRANDS, tint } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { countdown, festivalNow } from "@/lib/time";
import { cn } from "@/utils/cn";
import { Glyph } from "./Glyph";
import { ButtonLink } from "./ui";

/**
 * The masthead and the photography share seven columns. Whichever strand you
 * point at takes the room, and its letter widens with it.
 */
export function Hero() {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, { amount: 0.35 });
  const still = useReducedMotion();
  const { setStrands, goTo } = useFestival();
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
    <section ref={ref} id="top" aria-label="Welcome" className="flex min-h-[calc(100svh-3.5rem-3.75rem)] flex-col lg:min-h-[calc(100svh-4rem)]">

      <div className="strips min-h-[21rem] flex-1 px-4 md:px-8">
        {STRANDS.map((s, i) => {
          const on = i === active;
          return (
            <div
              key={s.id}
              className="relative flex min-w-0 basis-0 flex-col transition-[flex-grow] duration-[900ms] ease-widen"
              style={{ ...tint(s.id), flexGrow: on ? "var(--open)" : 1 }}
              onPointerEnter={(e) => e.pointerType === "mouse" && pick(i)}
            >
              <div className="h-[clamp(4.25rem,15.5svh,9.5rem)] shrink-0 overflow-hidden pt-1 [--sw:10px] md:[--sw:clamp(17px,1.95vw,34px)]">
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
                aria-label={on ? `See ${s.name.toLowerCase()} events` : `Show ${s.name}`}
                className="absolute inset-0 z-10"
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && pick(i)}
                onClick={() => {
                  if (!on) return pick(i);
                  if (s.id === "food") return goTo("food");
                  setStrands([s.id]);
                  goTo("events");
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="grid gap-x-10 gap-y-5 px-4 pt-5 pb-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:px-8 md:pt-7 md:pb-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <p className="text-[clamp(1.3rem,6.5vw,1.9rem)] leading-[1.08] md:text-[clamp(1.6rem,3.3vw,3.5rem)] md:leading-[1.06] font-medium tracking-[-0.03em] font-stretch-120%">
          <span className="block">362 days a year, this is a campus.</span>
          <span className="block">For three, it’s COLOURS ’27.</span>
        </p>
        <div className="flex flex-col justify-between gap-5">
          <p className="leading-snug">
            <span className="font-semibold">7 to 9 January 2027</span>
            <span className="text-mute">
              {" "}
              at Aditya University, Surampalem. Food, culture, sport and music, all on one campus. {countdown(festivalNow())}.
            </span>
          </p>
          <div className="flex items-center gap-2">
            <ButtonLink href="#passes" className="flex-1 md:flex-none">
              Get a pass
            </ButtonLink>
            <ButtonLink href="#events" look="line" className="flex-1 md:flex-none">
              See what’s on
            </ButtonLink>
            {!still && (
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Pause the slideshow" : "Play the slideshow"}
                className="ml-auto hidden size-12 place-items-center rounded-[3px] text-mute hover:bg-mist hover:text-ink lg:grid"
              >
                {playing ? <PauseIcon size={18} weight="fill" /> : <PlayIcon size={18} weight="fill" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
