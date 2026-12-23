import { useEffect, useRef, useState } from "react";
import { GAME_STRAND, type GameId } from "@/lib/game";
import { tint } from "@/data/strands";
import { cn } from "@/utils/cn";

const PERFECT = 0.09;
const GOOD = 0.21;

/** Tap on the beat. The pulse travels to the centre; hit it as it lands. */
export function DjTap({ onScore }: { onScore: (id: GameId, points: number) => void }) {
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [last, setLast] = useState<"perfect" | "good" | "miss" | null>(null);
  const [streak, setStreak] = useState(0);
  const [bpm, setBpm] = useState(112);
  const frame = useRef(0);
  const start = useRef(0);
  const strand = GAME_STRAND.dj;

  useEffect(() => {
    if (!running) return;
    const beat = 60000 / bpm;
    const tick = (now: number) => {
      const t = ((now - start.current) % beat) / beat;
      setPhase(t);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [running, bpm]);

  const hit = () => {
    if (!running) return;
    const d = Math.min(phase, 1 - phase);
    if (d <= PERFECT) {
      setLast("perfect");
      setStreak((s) => {
        onScore("dj", 2);
        return s + 1;
      });
    } else if (d <= GOOD) {
      setLast("good");
      setStreak((s) => {
        onScore("dj", 1);
        return s + 1;
      });
    } else {
      setLast("miss");
      setStreak(0);
    }
    if (Math.random() < 0.25) setBpm((b) => Math.min(150, Math.max(100, b + Math.round(Math.random() * 16 - 8))));
  };

  useEffect(() => {
    if (!running) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        hit();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <button
      type="button"
      onClick={hit}
      aria-label="Tap on the beat"
      className="relative flex min-h-[21rem] w-full flex-col items-center justify-center gap-4 overflow-hidden bg-(--c) text-(--on) select-none"
      style={tint(strand.id)}
    >
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3 text-[0.9375rem] font-semibold">
        <span>DJ tap · {bpm} bpm</span>
        <span>Streak {streak}</span>
      </div>

      <span className="relative grid place-items-center" aria-hidden="true">
        {running && (
          <span
            className="absolute rounded-full border-2 border-white/80"
            style={{ width: `${36 + (1 - phase) * 200}px`, height: `${36 + (1 - phase) * 200}px`, opacity: 0.25 + (1 - phase) * 0.75 }}
          />
        )}
        <span className={cn("grid size-14 place-items-center rounded-full transition-transform", last === "perfect" ? "scale-110 bg-ink text-white" : "bg-white text-ink")}>
          <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden="true">
            <path d="M9 18V6l10-2v12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="square" />
            <circle cx="6.5" cy="18" r="2.5" />
            <circle cx="16.5" cy="16" r="2.5" />
          </svg>
        </span>
      </span>

      <span className="relative text-center">
        <span className="block text-2xl font-semibold font-stretch-115% md:text-3xl">
          {!running ? "Feel the kick, tap the light." : last === null ? "Tap as the ring lands" : last === "perfect" ? "Perfect" : last === "good" ? "Good" : "Off beat"}
        </span>
        <span className="mt-1 block text-[0.9375rem] leading-snug text-(--on)">{running ? "Space bar works too." : "Tap when the ring reaches the centre. Perfect hits are worth two."}</span>
      </span>

      {!running && (
        <span
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          role="none"
          className="relative"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              start.current = performance.now();
              setLast(null);
              setStreak(0);
              setRunning(true);
            }}
            className="h-12 rounded-[3px] bg-white px-6 font-semibold text-ink"
          >
            Drop the needle
          </button>
        </span>
      )}
    </button>
  );
}
