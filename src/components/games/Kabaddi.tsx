import { useEffect, useRef, useState } from "react";
import { GAME_STRAND, type GameId } from "@/lib/game";
import { tint } from "@/data/strands";
import { cn } from "@/utils/cn";

interface Line {
  x: number;
  line: string;
  done?: boolean;
}

/**
 * Chant run. Hold the button to keep the chant going, and breathe before the
 * meter runs out. Each line you finish is a point.
 */
export function Kabaddi({ onScore }: { onScore: (id: GameId, points: number) => void }) {
  const [running, setRunning] = useState(false);
  const [holding, setHolding] = useState(false);
  const [air, setAir] = useState(1);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const frame = useRef(0);
  const strand = GAME_STRAND.kabaddi;

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setAir((a) => {
        const next = holding ? a - dt / 16 : a + dt / 7;
        if (next <= 0) {
          setRunning(false);
          setHolding(false);
          return 0;
        }
        return Math.min(1, next);
      });
      setLines((ls) => {
        if (!holding) return ls;
        const head = ls[ls.length - 1];
        if (!head || head.x > 0.9) {
          const s = Math.floor(now / 1000);
          return [...ls.slice(-12), { x: -0.08, line: `KABADDI KABADDI KABADDI ${(s * 16807) % 97 ? "KABADDI KABADDI" : "KABADDI"}` }];
        }
        const moved = ls.map((l, i) => (i === ls.length - 1 ? { ...l, x: l.x + dt * 0.62 } : l));
        const end = moved[moved.length - 1];
        if (end && end.x >= 1 && !end.done) {
          end.done = true;
          setScore((s) => {
            const next = s + 1;
            onScore("kabaddi", 1);
            return next;
          });
        }
        return moved;
      });
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [running, holding, onScore]);

  const done = !running && score > 0;

  return (
    <div className="relative flex min-h-[21rem] flex-col overflow-hidden bg-(--c) text-(--on) select-none" style={tint(strand.id)}>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3 text-[0.9375rem] font-semibold">
        <span>Chant run</span>
        <span>{score} {score === 1 ? "line" : "lines"}</span>
      </div>

      <div className="mx-4 mt-4 h-2 overflow-hidden bg-black/20" aria-hidden="true">
        <div className={cn("h-full transition-[width] duration-100", air < 0.25 ? "bg-white" : "bg-white/70")} style={{ width: `${air * 100}%` }} />
      </div>
      <p className="mx-4 mt-1.5 text-[0.8125rem] uppercase tracking-[0.14em] text-(--on)">{air < 0.25 ? "Breathe now" : "Breath left"}</p>

      <div className="relative min-h-0 flex-1">
        {lines.map((l, i) => (
          <span
            key={i}
            className="absolute top-[42%] text-xl font-semibold whitespace-nowrap opacity-80 font-stretch-115%"
            style={{ left: `${l.x * 100}%`, transform: "translateY(-50%)" }}
          >
            {l.line}
          </span>
        ))}
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-2xl leading-tight font-semibold font-stretch-115% md:text-3xl">
              {done ? `You finished ${score} ${score === 1 ? "line" : "lines"}.` : "Hold your breath, finish the line."}
            </p>
            <p className="max-w-[26rem] leading-snug text-(--on)">
              {done ? "Every finished line is a point. Let go to breathe." : "Hold the button to chant. Each full line is a point. Let go before your breath runs out."}
            </p>
            <button
              type="button"
              onClick={() => {
                setScore(0);
                setAir(1);
                setLines([]);
                setRunning(true);
              }}
              className="h-12 rounded-[3px] bg-white px-6 font-semibold text-ink"
            >
              {done ? "Go again" : "Start chanting"}
            </button>
          </div>
        )}
      </div>

      {running && (
        <button
          type="button"
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onContextMenu={(e) => e.preventDefault()}
          className={cn("m-4 h-16 touch-none rounded-[3px] text-lg font-semibold transition-transform", holding ? "scale-[0.99] bg-ink text-white" : "bg-white text-ink")}
        >
          {holding ? "Kabaddi kabaddi kabaddi" : "Hold to chant"}
        </button>
      )}
    </div>
  );
}
