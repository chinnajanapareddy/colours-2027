import { useEffect, useRef, useState } from "react";
import { GAME_STRAND, type GameId } from "@/lib/game";
import { tint } from "@/data/strands";
import { cn } from "@/utils/cn";

const COLS = 9;
const ROWS = 7;
const SHOWN = 2200;

interface Cell {
  mango: boolean;
  peek: boolean;
}

/** Memory run: watch where the mangoes hide, then pick all nine. */
export function Mango({ onScore }: { onScore: (id: GameId, points: number) => void }) {
  const [phase, setPhase] = useState<"idle" | "show" | "play" | "done">("idle");
  const [cells, setCells] = useState<Cell[]>([]);
  const [found, setFound] = useState(0);
  const [round, setRound] = useState(1);
  const strand = GAME_STRAND.mango;
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const begin = () => {
    const mangoes = new Set<number>();
    while (mangoes.size < 9) mangoes.add(Math.floor(Math.random() * COLS * ROWS));
    setCells(Array.from({ length: COLS * ROWS }, (_, i) => ({ mango: mangoes.has(i), peek: false })));
    setFound(0);
    setPhase("show");
    timers.current.push(window.setTimeout(() => setPhase("play"), SHOWN));
  };

  const pick = (i: number) => {
    if (phase !== "play") return;
    const cell = cells[i];
    if (cell.peek) return;
    const next = cells.map((c, j) => (j === i ? { ...c, peek: true } : c));
    setCells(next);
    if (!cell.mango) {
      setPhase("done");
      timers.current.push(window.setTimeout(() => setRound((r) => r + 1), 1200));
      return;
    }
    const got = found + 1;
    setFound(got);
    onScore("mango", 1);
    if (got === 9) {
      setPhase("done");
      timers.current.push(window.setTimeout(() => setRound((r) => r + 1), 1200));
    }
  };

  return (
    <div className="flex min-h-[21rem] flex-col overflow-hidden bg-(--c) text-(--on) select-none" style={tint(strand.id)}>
      <div className="flex items-center justify-between px-4 pt-3 pb-2 text-[0.9375rem] font-semibold">
        <span>Memory run · round {round}</span>
        <span>{found}/9 found</span>
      </div>

      <div className="mx-4 grid flex-1 touch-manipulation grid-cols-9 gap-1 md:gap-1.5">
        {cells.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => pick(i)}
            aria-label={c.peek ? (c.mango ? "A mango" : "Empty square") : `Square ${i + 1}`}
            className={cn(
              "relative aspect-square rounded-[2px] transition-all duration-300",
              phase === "show" && c.mango ? "scale-100 bg-ink" : phase === "show" ? "bg-white/25" : c.peek ? (c.mango ? "scale-95 bg-ink" : "scale-95 bg-white/60") : "bg-white/25 hover:bg-white/40",
            )}
          >
            {((phase === "show" && c.mango) || (c.peek && c.mango)) && (
              <svg viewBox="0 0 24 24" className="absolute inset-0 m-auto size-4 md:size-5" aria-hidden="true">
                <ellipse cx="12" cy="13" rx="7" ry="8" fill="#f9b503" />
                <path d="M12 5c1-2 3-3 5-2-1 2-3 3-5 2z" fill="#07853f" />
              </svg>
            )}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-[0.9375rem] leading-snug text-(--on)">
          {phase === "show" ? "Remember where they are." : phase === "play" ? "Pick the squares with mangoes. One miss ends the round." : found === 9 ? "All nine. Well remembered." : `Out at ${found}. The field resets.`}
        </p>
        {phase !== "show" && phase !== "play" && (
          <button type="button" onClick={begin} className="h-11 shrink-0 rounded-[3px] bg-white px-5 font-semibold text-ink">
            {phase === "idle" ? "Start" : "Next round"}
          </button>
        )}
      </div>
    </div>
  );
}
