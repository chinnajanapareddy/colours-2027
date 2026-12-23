import { useState } from "react";
import { tint } from "@/data/strands";
import { GAME_STRAND, campusBoard, gamerName, readScores, setGamerName, total, writeScores, type GameId, type Scores } from "@/lib/game";
import { cn } from "@/utils/cn";
import { Contests } from "./Contests";
import { DjTap } from "./DjTap";
import { Kabaddi } from "./Kabaddi";
import { Mango } from "./Mango";
import { Punugulu } from "./Punugulu";

const RULES: { id: GameId; name: string; how: string; play: (p: { onScore: (id: GameId, points: number) => void }) => React.ReactNode }[] = [
  { id: "kabaddi", name: "Chant run", how: "Hold to chant, breathe before the breath runs out. Every finished line is a point.", play: (p) => <Kabaddi {...p} /> },
  { id: "punugulu", name: "Catch the punugulu", how: "Catch the golden ones, let the chillies fall. Forty-five seconds.", play: (p) => <Punugulu {...p} /> },
  { id: "mango", name: "Mango Park memory", how: "Nine mangoes hide in the park. Watch them, then pick all nine. One miss ends the round.", play: (p) => <Mango {...p} /> },
  { id: "dj", name: "DJ tap", how: "Tap when the ring lands on the deck. Perfect hits are worth two.", play: (p) => <DjTap {...p} /> },
];

export function Games() {
  const [scores, setScores] = useState<Scores>(readScores);
  const [playing, setPlaying] = useState<GameId | null>(null);
  const [name, setName] = useState(gamerName);

  const score = (id: GameId, points: number) =>
    setScores((s) => {
      const next = { ...s, [id]: s[id] + points };
      writeScores(next);
      return next;
    });

  const board = campusBoard(scores);
  const mine = board.find((r) => r.mine)!;
  const rank = board.indexOf(mine) + 1;

  return (
    <>
      <section id="games" aria-labelledby="games-title" className="px-4 py-16 md:px-8 md:py-24">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 md:mb-10">
          <div>
            <h2 id="games-title" className="text-[clamp(2rem,8vw,4.5rem)] leading-[1] font-semibold tracking-[-0.03em] font-stretch-115%">
              Play the fest
            </h2>
            <p className="mt-4 max-w-[36rem] text-lg leading-snug text-mute md:text-xl">
              Four small games, built around the campus. Scores stay on this phone and stack into the board below.
            </p>
          </div>
          <label className="flex h-12 items-center gap-2 rounded-[3px] border border-line px-3">
            <span className="text-[0.9375rem] font-semibold">Playing as</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setGamerName(name.trim() || "Guest")}
              maxLength={16}
              placeholder="Guest"
              className="w-28 bg-transparent outline-none placeholder:text-mute"
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {RULES.map((g) => {
            const strand = GAME_STRAND[g.id];
            const on = playing === g.id;
            return (
              <article key={g.id} className={cn("overflow-hidden rounded-[3px]", on && "md:col-span-2")}>
                <div className="flex items-center justify-between bg-(--c) px-4 py-2.5 text-(--on)" style={tint(strand.id)}>
                  <button type="button" onClick={() => setPlaying(on ? null : g.id)} aria-expanded={on} className="flex min-w-0 items-baseline gap-3 text-left">
                    <span className="text-xl font-semibold md:text-2xl">{g.name}</span>
                    <span className="hidden text-[0.9375rem] sm:inline" style={{ color: strand.on }}>
                      {g.how}
                    </span>
                  </button>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="text-xl font-semibold tabular-nums">{scores[g.id]}</span>
                    <button type="button" onClick={() => setPlaying(on ? null : g.id)} className="h-10 rounded-[3px] bg-white px-4 font-semibold text-ink">
                      {on ? "Close" : "Play"}
                    </button>
                  </span>
                </div>
                {on && g.play({ onScore: score })}
              </article>
            );
          })}
        </div>

        <div className="mt-12 border-t-2 border-ink pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h3 className="text-2xl leading-tight font-semibold">Campus board</h3>
            <p className="text-[0.9375rem] font-semibold text-mute">
              You are #{rank} with {total(scores)} points
            </p>
          </div>
          <ol className="mt-4 grid gap-x-10 md:grid-cols-2 lg:grid-cols-3">
            {board.map((r, i) => (
              <li key={r.name} className={cn("flex items-baseline gap-3 border-t border-line py-3", r.mine && "font-semibold")}>
                <span className="w-6 shrink-0 text-mute tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">
                  {r.name}
                  {r.mine && " (you)"}
                </span>
                <span className="text-[0.9375rem] text-mute tabular-nums">{[r.kabaddi, r.punugulu, r.mango, r.dj].filter((n) => n).join(" + ") || "0"}</span>
                <span className="w-10 text-right tabular-nums">{(r as never)["sum"]}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <Contests />
    </>
  );
}
