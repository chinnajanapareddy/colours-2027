import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { VOICES, type Voice } from "@/data/content";
import { STRAND } from "@/data/strands";
import { cn } from "@/utils/cn";
import { Photo, Title } from "./ui";

/** A photograph that drifts a little slower than the page. */
function Drift({ voice, className, sizes }: { voice: Voice; className?: string; sizes: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);
  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)} style={{ background: STRAND[voice.strand].hex }}>
      <motion.div className="absolute inset-x-0 -inset-y-[7%]" style={{ y: still ? 0 : y }}>
        <Photo id={voice.photo!} alt={voice.alt!} sizes={sizes} />
      </motion.div>
    </div>
  );
}

const Who = ({ voice }: { voice: Voice }) => (
  <figcaption className="mt-4 leading-snug">
    <span className="font-semibold">{voice.name}</span>
    <span className="block text-mute">{voice.who}</span>
  </figcaption>
);

export function Voices() {
  const [lead, second, ...rest] = VOICES;
  return (
    <section id="voices" aria-labelledby="voices-title" className="px-4 py-16 md:px-8 md:py-28">
      <div className="mb-8 md:mb-14">
        <Title>
          <span id="voices-title">Heard in 2025</span>
        </Title>
      </div>

      <div className="grid gap-x-8 gap-y-14 md:grid-cols-12 md:gap-y-24">
        <figure className="grid gap-6 md:col-span-12 md:grid-cols-12 md:gap-8">
          <Drift voice={lead} className="aspect-[4/3] md:col-span-7 md:aspect-[16/11]" sizes="(min-width: 768px) 58vw, 100vw" />
          <div className="md:col-span-5 md:self-end">
            <blockquote className="text-[clamp(1.6rem,2.75vw,2.75rem)] leading-[1.12] font-medium tracking-[-0.02em] font-stretch-105%">{lead.quote}</blockquote>
            <Who voice={lead} />
          </div>
        </figure>

        <figure className="flex flex-col-reverse gap-5 md:col-span-12 lg:col-span-7 lg:justify-end">
          <div>
            <blockquote className="max-w-[24em] text-[clamp(1.35rem,1.9vw,1.9rem)] leading-[1.18] font-medium tracking-[-0.015em]">{second.quote}</blockquote>
            <Who voice={second} />
          </div>
          <Drift voice={second} className="aspect-[3/2]" sizes="(min-width: 768px) 58vw, 100vw" />
        </figure>

        <div className="grid content-start gap-y-12 md:col-span-12 lg:col-span-5 lg:gap-y-14 lg:pt-24">
          {rest.map((v) => (
            <figure key={v.name} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-5 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-6">
              <Drift voice={v} className="aspect-[4/5]" sizes="160px" />
              <div>
                <blockquote className="text-xl leading-snug font-medium">{v.quote}</blockquote>
                <Who voice={v} />
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
