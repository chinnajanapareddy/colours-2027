import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState } from "react";
import { NIGHTS } from "@/data/content";
import { EVENT } from "@/data/events";
import { useFestival } from "@/lib/festival";
import { clock, DAYS } from "@/lib/time";
import { Button, Photo } from "./ui";

type Night = (typeof NIGHTS)[number];

function Panel({ night, enter }: { night: Night; enter?: MotionValue<number> }) {
  const { hasEvent, toggleEvent } = useFestival();
  const e = EVENT[night.event];
  const on = hasEvent(e.id);
  const rest = useMotionValue(0);
  const x = useTransform(enter ?? rest, (v) => `${v}%`);
  const lag = useTransform(enter ?? rest, (v) => `${v * -0.55}%`);
  return (
    <motion.article className="absolute inset-0 overflow-hidden bg-ink text-white" style={{ x }}>
      <motion.div className="absolute inset-0" style={{ x: lag }}>
        <Photo id={night.photo} alt={night.alt} />
      </motion.div>
      <div className="absolute inset-0 bg-linear-to-t from-ink from-5% via-ink/25 via-50% to-ink/65" />
      <div className="absolute inset-x-0 bottom-0 grid gap-x-10 gap-y-4 px-4 pb-36 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:items-end md:px-8 md:pb-24">
        <h3 className="text-[clamp(3.1rem,11vw,10.5rem)] leading-[0.88] font-semibold tracking-[-0.04em] font-stretch-125%">{e.title}</h3>
        <div className="max-w-md">
          <p className="text-xl leading-snug font-semibold">
            {DAYS[e.day - 1].long}, {clock(e.start)}
          </p>
          <p className="mt-1.5 text-lg leading-snug text-white/85">{night.line}</p>
          <Button look={on ? "ghost" : "paper"} className="mt-5" onClick={() => toggleEvent(e.id)} aria-pressed={on}>
            {on ? "In your plan" : "Add to plan"}
          </Button>
        </div>
      </div>
    </motion.article>
  );
}

/** Three nights, one stage. Scrolling pulls each night across the one before it. */
export function Nights() {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const second = useTransform(scrollYProgress, [0.12, 0.45], [100, 0]);
  const third = useTransform(scrollYProgress, [0.58, 0.92], [100, 0]);
  const [index, setIndex] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setIndex(v > 0.75 ? 2 : v > 0.28 ? 1 : 0));

  if (still)
    return (
      <section ref={ref} aria-label="Nights on the Main Stage" className="bg-ink">
        {NIGHTS.map((n) => (
          <div key={n.event} className="relative h-[80svh]">
            <Panel night={n} />
          </div>
        ))}
      </section>
    );

  return (
    <section ref={ref} aria-label="Nights on the Main Stage" className="relative h-[320svh] bg-ink">
      <div className="sticky top-14 h-[calc(100svh-3.5rem)] overflow-hidden md:top-16 md:h-[calc(100svh-4rem)]">
        <Panel night={NIGHTS[0]} />
        <Panel night={NIGHTS[1]} enter={second} />
        <Panel night={NIGHTS[2]} enter={third} />
        <p className="absolute top-5 left-4 z-10 max-w-[16em] text-xl leading-snug font-medium text-white md:top-8 md:left-8 md:text-2xl">
          After seven, everyone ends up at the Main Stage.
        </p>
        <div className="absolute inset-x-4 bottom-20 z-10 flex gap-1.5 md:inset-x-8 md:bottom-9" aria-hidden="true">
          {DAYS.map((d, i) => (
            <span
              key={d.n}
              className="basis-0 border-t-2 pt-1.5 text-[0.9375rem] font-semibold text-white transition-[flex-grow,opacity] duration-700 ease-widen"
              style={{ flexGrow: i === index ? 3 : 1, opacity: i === index ? 1 : 0.55 }}
            >
              {d.short}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
