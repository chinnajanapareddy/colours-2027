import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { STRANDS } from "@/data/strands";
import { Glyph } from "./Glyph";

/** How wide each letter grows as the wordmark opens. */
const GROW = [1.7, 1.05, 1.25, 1.05, 1.35, 1.15, 1.5];

/* Plays once per page load, never on tab switches inside the app. */
let played = false;

/**
 * The opening: COLOURS starts narrow and black, stretches to full width while
 * each letter takes its colour, then the whole curtain lifts away.
 * Tap anywhere to skip it. With reduced motion it never appears.
 */
export function Intro() {
  const still = useReducedMotion();
  const [gone, setGone] = useState(played || !!still);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (gone) return;
    document.documentElement.style.overflow = "hidden";
    const lift = setTimeout(() => setLeaving(true), 2150);
    const safety = setTimeout(finish, 3400);
    return () => {
      document.documentElement.style.overflow = "";
      clearTimeout(lift);
      clearTimeout(safety);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone]);

  function finish() {
    played = true;
    document.documentElement.style.overflow = "";
    setGone(true);
  }

  if (gone) return null;

  const skip = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(finish, 720);
  };

  return (
    <motion.div
      role="img"
      aria-label="COLOURS ’27, Aditya University, 7 to 9 January 2027"
      onClick={skip}
      animate={{ y: leaving ? "-100%" : "0%" }}
      transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
      onAnimationComplete={() => leaving && finish()}
      className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-white px-4"
    >
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.5 }}
        className="mb-4 text-[0.8125rem] font-semibold tracking-[0.34em] text-mute md:mb-6 md:text-sm"
      >
        ADITYA UNIVERSITY
      </motion.p>

      <div className="flex h-[clamp(84px,17vw,180px)] w-full max-w-[1120px] items-stretch [--sw:clamp(9px,1.9vw,24px)]" aria-hidden="true">
        {STRANDS.map((s, i) => (
          <motion.span
            key={s.id}
            className="glyph-box h-full min-w-0 basis-0"
            initial={{ flexGrow: 1, color: "#101114", opacity: 0 }}
            animate={{ flexGrow: [1, 1, GROW[i]], color: ["#101114", "#101114", s.hex], opacity: [0, 1, 1] }}
            transition={{ duration: 1.55, times: [0, 0.42, 1], delay: 0.08 + i * 0.055, ease: [0.22, 1, 0.36, 1] }}
          >
            <Glyph ch={s.letter} />
          </motion.span>
        ))}
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.4 }}
          className="mx-[0.35em] mt-[0.06em] h-[9%] w-[clamp(4px,0.7vw,9px)] shrink-0 bg-ink"
        />
        {(["2", "7"] as const).map((ch, i) => (
          <motion.span
            key={ch}
            className="glyph-box h-full min-w-0 basis-0"
            style={{ flexGrow: 0.68 }}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 1.22 + i * 0.12, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <Glyph ch={ch} />
          </motion.span>
        ))}
      </div>

      <div className="mt-5 flex h-1.5 w-full max-w-[1120px] gap-1 md:mt-7" aria-hidden="true">
        {STRANDS.map((s, i) => (
          <motion.span
            key={s.id}
            className="flex-1 origin-left"
            style={{ background: s.hex }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 1.3 + i * 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </div>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.55, duration: 0.5 }}
        className="mt-5 text-center text-lg font-medium text-mute md:mt-7 md:text-xl"
      >
        7 · 8 · 9 January 2027 — Surampalem
      </motion.p>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.6 }}
        className="absolute bottom-6 text-sm text-faint"
      >
        Tap anywhere to skip
      </motion.p>
    </motion.div>
  );
}
