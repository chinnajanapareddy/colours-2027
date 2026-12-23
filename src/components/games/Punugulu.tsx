import { useEffect, useRef, useState } from "react";
import { GAME_STRAND, type GameId } from "@/lib/game";
import { tint } from "@/data/strands";
import { cn } from "@/utils/cn";

interface Item {
  id: number;
  x: number;
  y: number;
  v: number;
  chilli: boolean;
}

/** Catching game: catch the hot punugulu, miss the chillies. 45 seconds. */
export function Punugulu({ onScore }: { onScore: (id: GameId, points: number) => void }) {
  const [running, setRunning] = useState(false);
  const [x, setX] = useState(0.5);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(45);
  const [items, setItems] = useState<Item[]>([]);
  const [flash, setFlash] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const strand = GAME_STRAND.punugulu;

  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    let spawn = 0;
    const t = setInterval(() => {
      const left = 45 - (Date.now() - start) / 1000;
      setTime(Math.max(0, Math.ceil(left)));
      if (left <= 0) {
        clearInterval(t);
        setRunning(false);
        setItems([]);
        return;
      }
      spawn -= 1;
      setItems((list) => {
        let next = list
          .map((it) => ({ ...it, y: it.y + it.v }))
          .filter((it) => {
            if (it.y >= 0.86 && it.y <= 0.94 && Math.abs(it.x - x) < 0.075) {
              if (it.chilli) setFlash(true);
              else {
                setScore((s) => s + 1);
                onScore("punugulu", 1);
              }
              return false;
            }
            return it.y < 1;
          });
        if (spawn <= 0) {
          spawn = Math.max(2, 7 - Math.floor((45 - left) / 9));
          next = [...next.slice(-16), { id: Math.random(), x: 0.06 + Math.random() * 0.88, y: -0.08, v: 0.010 + Math.random() * 0.007, chilli: Math.random() < 0.28 }];
        }
        return next;
      });
      setFlash(false);
    }, 50);
    return () => clearInterval(t);
  }, [running, x, onScore]);

  useEffect(() => {
    if (!running) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setX((v) => Math.max(0.06, v - 0.06));
      if (e.key === "ArrowRight") setX((v) => Math.min(0.94, v + 0.06));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [running]);

  const move = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    setX(Math.min(0.94, Math.max(0.06, (e.clientX - r.left) / r.width)));
  };

  return (
    <div ref={box} onPointerMove={move} onPointerDown={move} className="relative min-h-[21rem] overflow-hidden bg-(--c) text-(--on) select-none" style={tint(strand.id)}>
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-3 text-[0.9375rem] font-semibold">
        <span>Catch the punugulu</span>
        <span>{score} · {time}s</span>
      </div>
      <div className={cn("absolute inset-0 transition-colors", flash && "bg-ink/25")} />

      {items.map((it) => (
        <span
          key={it.id}
          className={cn("absolute size-8 rounded-full md:size-9", it.chilli ? "rotate-45 rounded-br-none bg-ink" : "bg-ink/80 [background-image:radial-gradient(circle_at_35%_30%,#f9b503_38%,transparent_40%)]")}
          style={{ left: `calc(${it.x * 100}% - 1rem)`, top: `${it.y * 100}%`, boxShadow: it.chilli ? "none" : "inset 0 -3px 0 rgba(0,0,0,.35)" }}
        />
      ))}

      <span className="absolute bottom-3 h-3 w-16 -translate-x-1/2 rounded-full bg-ink" style={{ left: `${x * 100}%` }} aria-hidden="true" />
      <span className="absolute bottom-6 h-1.5 w-24 -translate-x-1/2 rounded-full bg-white/50" style={{ left: `${x * 100}%` }} aria-hidden="true" />

      {!running && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-(--c)/90 p-6 text-center">
          <p className="text-2xl leading-tight font-semibold font-stretch-115% md:text-3xl">
            {score > 0 ? `${score} caught. Hot ones only.` : "Punugulu, straight off the kadai."}
          </p>
          <p className="max-w-[26rem] leading-snug text-(--on)">Catch the golden ones, let the black chillies fall. Move with your finger or arrow keys. Forty-five seconds.</p>
          <button
            type="button"
            onClick={() => {
              setScore(0);
              setTime(45);
              setItems([]);
              setRunning(true);
            }}
            className="h-12 rounded-[3px] bg-white px-6 font-semibold text-ink"
          >
            {score > 0 ? "Again" : "Start frying"}
          </button>
        </div>
      )}
    </div>
  );
}
