import { ArrowsClockwiseIcon, CalendarPlusIcon, DownloadSimpleIcon, LinkSimpleIcon, PersonSimpleWalkIcon, WarningIcon, XIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { PLACE } from "@/data/places";
import { STRANDS, tint, type StrandId } from "@/data/strands";
import { saveCalendar, savePoster, shareLink } from "@/lib/export";
import { useFestival } from "@/lib/festival";
import { buildPlan, clashesWith, mix, parsePlan, type PlanItem } from "@/lib/planner";
import { walk } from "@/lib/route";
import { clock, DAYS, duration, type Day } from "@/lib/time";
import { cn } from "@/utils/cn";
import { Glyph } from "./Glyph";
import { Button, Title, VegMark } from "./ui";

/** The wordmark as an equaliser: letters widen with the hours you give them. */
function Equaliser({ minutes, onPick, hint, pressed }: { minutes: number[]; onPick: (s: StrandId) => void; hint: (name: string) => string; pressed?: StrandId[] }) {
  const total = minutes.reduce((a, b) => a + b, 0);
  return (
    <div className="flex gap-1 md:gap-2">
      {STRANDS.map((s, i) => {
        const on = minutes[i] > 0;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s.id)}
            aria-pressed={pressed ? pressed.includes(s.id) : undefined}
            aria-label={`${s.name}, ${on ? duration(minutes[i]) : "none"}. ${hint(s.name)}`}
            className="group min-w-0 basis-0 transition-[flex-grow] duration-[900ms] ease-widen"
            style={{ ...tint(s.id), flexGrow: total ? 0.75 + (minutes[i] / total) * 8 : 1 }}
          >
            <span className="glyph-box block h-14 transition-colors duration-500 [--sw:8px] md:h-28 md:[--sw:clamp(14px,1.6vw,26px)]" style={{ color: on ? "var(--color-ink)" : "var(--color-line)" }}>
              <Glyph ch={s.letter} />
            </span>
            <span className="relative mt-1.5 block h-36 overflow-hidden bg-(--c) md:mt-3 md:h-56">
              <img
                src={s.photo}
                alt=""
                className={cn("absolute top-0 left-1/2 h-full w-full min-w-[9rem] -translate-x-1/2 object-cover transition-[filter,opacity] duration-700 md:min-w-[18rem]", !on && "opacity-45 grayscale group-hover:opacity-100 group-hover:grayscale-0")}
                style={{ objectPosition: s.focus }}
              />
              <span className={cn("absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-(--c) to-transparent", !on && "opacity-70")} />
              <span className={cn("absolute bottom-2.5 left-1/2 -translate-x-1/2 rotate-180 text-left leading-tight font-semibold whitespace-nowrap text-(--on) [writing-mode:vertical-rl]", on && "md:bottom-3 md:left-3 md:translate-x-0 md:rotate-0 md:[writing-mode:horizontal-tb]")}>
                {s.name}
                {on && <span className="hidden font-medium md:block">{duration(minutes[i])}</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Stop({ item, items, onRemove }: { item: PlanItem; items: PlanItem[]; onRemove?: () => void }) {
  const { openEvent, showOnMap } = useFestival();
  const clash = clashesWith(item, items)[0];
  return (
    <div className="flex gap-3">
      <span className="w-[3.9rem] shrink-0 pt-2.5 leading-tight font-semibold font-stretch-80% whitespace-nowrap">{clock(item.start)}</span>
      <div className="relative min-w-0 flex-1 bg-(--c) text-(--on)" style={{ ...tint(item.strand), minHeight: 58 + Math.min(item.end - item.start, 180) * 0.22 }}>
        <button
          type="button"
          onClick={() => (item.eventId ? openEvent(item.eventId) : showOnMap("food-street"))}
          className={cn("block size-full p-2.5 text-left", onRemove && "pr-11")}
        >
          <span className="block leading-tight font-semibold">{item.title}</span>
          <span className="block text-[0.9375rem] leading-tight">
            {item.stallId ? "Food Street" : PLACE[item.place].name}, {duration(item.end - item.start)}
          </span>
          {clash && (
            <span className="mt-2 inline-flex items-center gap-1.5 bg-white px-2 py-1 text-[0.9375rem] leading-tight font-medium text-ink">
              <WarningIcon size={15} weight="fill" className="shrink-0 text-music" />
              Overlaps {clash.title}
            </span>
          )}
        </button>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Remove ${item.title}`} className="absolute top-0 right-0 grid size-10 place-items-center opacity-80 hover:opacity-100">
            <XIcon size={16} weight="bold" />
          </button>
        )}
      </div>
    </div>
  );
}

function DayColumn({ day, items, onRemove }: { day: Day; items: PlanItem[]; onRemove?: (token: string) => void }) {
  const mine = items.filter((i) => i.day === day);
  const { goTo } = useFestival();
  return (
    <div className="w-[82vw] max-w-sm shrink-0 snap-start md:w-auto md:max-w-none md:shrink">
      <h3 className="mb-4 border-t-2 border-ink pt-2.5 text-2xl leading-tight font-semibold">
        {DAYS[day - 1].long} {DAYS[day - 1].date}
      </h3>
      <ul>
        <AnimatePresence initial={false}>
          {mine.map((item, i) => {
            const next = mine[i + 1];
            const between = next ? next.start - item.end : 0;
            const steps = next && between >= 0 ? walk(item.place, next.place) : null;
            return (
              <motion.li key={item.token} layout="position" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                <Stop item={item} items={mine} onRemove={onRemove && (() => onRemove(item.token))} />
                {next && (
                  <p className="flex min-h-8 items-center gap-1.5 py-1 pl-[4.65rem] text-[0.9375rem] leading-tight text-mute">
                    {steps && steps.minutes > 0 && <PersonSimpleWalkIcon size={16} weight="bold" className="shrink-0" />}
                    <span>
                      {[
                        steps && steps.minutes > 0 && `${steps.minutes} min walk`,
                        between - (steps?.minutes ?? 0) >= 30 && `${duration(between - (steps?.minutes ?? 0))} free`,
                      ]
                        .filter(Boolean)
                        .join(", then ")}
                    </span>
                  </p>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {!mine.length && (
        <p className="leading-snug text-mute">
          Nothing here yet.{" "}
          <button type="button" onClick={() => goTo("events")} className="font-semibold text-ink underline underline-offset-4">
            Add something
          </button>
        </p>
      )}
    </div>
  );
}

export function Planner() {
  const { tokens, items, replace, remove, shared, dismissShared, goTo, setStrands, say } = useFestival();
  const [likes, setLikes] = useState<StrandId[]>(["dance", "food", "music"]);
  const [pace, setPace] = useState<"easy" | "full">("easy");
  const [veg, setVeg] = useState(false);
  const [busy, setBusy] = useState(false);

  const draft = useMemo(() => buildPlan({ likes, pace, veg }), [likes, pace, veg]);
  const mode = shared ? "shared" : tokens.length ? "mine" : "draft";
  const shown = useMemo(() => (mode === "shared" ? parsePlan(shared!) : mode === "mine" ? items : parsePlan(draft)), [mode, shared, items, draft]);
  const minutes = useMemo(() => mix(shown), [shown]);

  const pick = (id: StrandId) => {
    if (mode === "draft") return setLikes((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    if (id === "food") return goTo("food");
    setStrands([id]);
    goTo("events");
  };

  const segment = "h-9 rounded-[2px] px-3.5 font-semibold transition-colors";

  return (
    <section id="plan" aria-labelledby="plan-title" className="px-4 py-16 md:px-8 md:py-28">
      <div className="mb-7 md:mb-10">
        <Title>
          <span id="plan-title">Your three days</span>
        </Title>
        <p className="mt-4 max-w-[34rem] text-lg leading-snug text-mute md:mt-6 md:text-xl md:leading-snug">
          {mode === "shared"
            ? "Someone sent you their plan. Keep it, or start one of your own."
            : mode === "mine"
              ? "The more time you give something, the wider its letter grows. Tap a letter to add more of it."
              : "Tap the letters you like. We’ll fill three days, leave time for lunch and count the walking."}
        </p>
      </div>

      <Equaliser minutes={minutes} onPick={pick} pressed={mode === "draft" ? likes : undefined} hint={(n) => (mode === "draft" ? `Tap to add or drop ${n.toLowerCase()}` : `Find more ${n.toLowerCase()}`)} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 md:mt-7">
        {mode === "draft" && (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Pace" className="flex rounded-[3px] bg-mist p-1">
                {(["easy", "full"] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={pace === p} onClick={() => setPace(p)} className={cn(segment, pace === p ? "bg-white" : "text-mute hover:text-ink")}>
                    {p === "easy" ? "Easy pace" : "Packed"}
                  </button>
                ))}
              </div>
              <button type="button" aria-pressed={veg} onClick={() => setVeg((v) => !v)} className={cn("flex h-11 items-center gap-2 rounded-[3px] px-3.5 font-semibold transition-colors", veg ? "bg-ink text-white" : "bg-mist hover:bg-line")}>
                <VegMark veg />
                Veg only
              </button>
            </div>
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 md:w-auto">
              <span className="text-mute">Only a suggestion until you keep it.</span>
              <Button disabled={!draft.length} onClick={() => replace(draft, "Saved. Your plan stays on this phone.")} className="w-full md:w-auto">
                Keep this plan
              </Button>
            </div>
          </>
        )}
        {mode === "shared" && (
          <div className="flex w-full flex-wrap gap-2">
            <Button
              onClick={() => {
                replace(shared!, "Saved. It’s your plan now.");
                dismissShared();
              }}
            >
              Keep this plan
            </Button>
            <Button look="line" onClick={dismissShared}>
              Make my own
            </Button>
          </div>
        )}
        {mode === "mine" && (
          <div className="flex w-full flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  if ((await savePoster(items)) === "saved") say("Your poster is in your downloads.");
                } catch {
                  say("The poster could not be drawn on this browser.");
                }
                setBusy(false);
              }}
            >
              <DownloadSimpleIcon size={18} weight="bold" />
              {busy ? "Drawing your poster" : "Save as a poster"}
            </Button>
            <Button look="line" onClick={() => saveCalendar(items)}>
              <CalendarPlusIcon size={18} weight="bold" />
              Add to calendar
            </Button>
            <Button
              look="line"
              onClick={async () => {
                const url = shareLink(tokens);
                try {
                  await navigator.clipboard.writeText(url);
                  say("Link copied. Send it to whoever you’re coming with.");
                } catch {
                  window.prompt("Copy this link", url);
                }
              }}
            >
              <LinkSimpleIcon size={18} weight="bold" />
              Copy link
            </Button>
            <Button look="line" onClick={() => replace(buildPlan({ likes: likes.length ? likes : STRANDS.map((s) => s.id), pace: "full", veg }, tokens), "Gaps filled.")}>
              <ArrowsClockwiseIcon size={18} weight="bold" />
              Fill the gaps
            </Button>
            <Button look="line" onClick={() => replace([], "Plan cleared.")} className="border-transparent text-mute hover:border-transparent hover:text-ink">
              Start again
            </Button>
          </div>
        )}
      </div>

      {mode === "draft" && !draft.length ? (
        <p className="mt-10 text-xl">Pick at least one letter and your days will fill up here.</p>
      ) : (
        <div className="no-scrollbar -mx-4 mt-9 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 md:mx-0 md:mt-12 md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:px-0">
          {DAYS.map((d) => (
            <DayColumn key={d.n} day={d.n} items={shown} onRemove={mode === "mine" ? remove : undefined} />
          ))}
        </div>
      )}
    </section>
  );
}
