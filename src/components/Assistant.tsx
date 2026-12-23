import { ArrowUpIcon, MapPinIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { PLACE } from "@/data/places";
import { STRAND, type StrandId } from "@/data/strands";
import { ask, type Memory, type Reply } from "@/lib/assistant";
import { useFestival } from "@/lib/festival";
import { parsePlan } from "@/lib/planner";
import { walk } from "@/lib/route";
import { clock, dayName } from "@/lib/time";
import { Button, ButtonLink, EventRow, Swatch, Title, VegMark } from "./ui";

type Message = { id: number; from: "you"; text: string } | { id: number; from: "rangu"; reply: Reply };

const QUESTIONS = [
  "What’s on Friday evening?",
  "Veg food under ₹50",
  "How do I get from the gate to Mango Park?",
  "Plan my Saturday around dance and food",
  "Where’s the coffee, and how far is it from the kabaddi?",
];

function Answer({ reply, onAsk, latest }: { reply: Reply; onAsk: (q: string) => void; latest: boolean }) {
  const { showOnMap, replace, items, goTo } = useFestival();
  const plan = reply.plan ? parsePlan(reply.plan) : [];
  return (
    <div className="max-w-[34rem]">
      <div className="bg-white text-ink">
        <p className="px-4 py-3 leading-snug">{reply.text}</p>

        {reply.events && (
          <ul className="divide-y divide-line border-t border-line px-4">
            {reply.events.map((e) => (
              <li key={e.id}>
                <EventRow event={e} withDay />
              </li>
            ))}
          </ul>
        )}

        {reply.dishes && (
          <ul className="divide-y divide-line border-t border-line px-4">
            {reply.dishes.map(({ stall, dish }) => (
              <li key={stall.id + dish.name} className="grid grid-cols-[1rem_1fr_auto] gap-x-3 py-2.5">
                <VegMark veg={dish.veg} className="mt-1" />
                <span className="leading-snug">
                  <span className="font-semibold">{dish.name}</span>
                  <span className="block text-[0.9375rem] text-mute">
                    {stall.name}, stall {stall.number}
                  </span>
                </span>
                <span className="text-lg leading-snug font-semibold font-stretch-85%">₹{dish.price}</span>
              </li>
            ))}
          </ul>
        )}

        {plan.length > 0 && (
          <>
            <ul className="border-t border-line px-4 py-2">
              {plan.map((i, n) => (
                <li key={i.token} className="flex items-baseline gap-3 py-1.5 leading-snug">
                  <span className="w-[4.1rem] shrink-0 font-semibold font-stretch-80% whitespace-nowrap">{clock(i.start)}</span>
                  <Swatch strand={i.strand} className="self-center" />
                  <span>
                    {i.title}
                    {(n === 0 || plan[n - 1].day !== i.day) && plan.some((x) => x.day !== i.day) && <span className="text-mute">, {dayName(i.day)}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="px-4 pb-4">
              <Button
                size="sm"
                onClick={() => {
                  const days = new Set(plan.map((i) => i.day));
                  replace([...items.filter((i) => !days.has(i.day)).map((i) => i.token), ...reply.plan!], "Saved to your plan.");
                  goTo("plan");
                }}
              >
                Keep this plan
              </Button>
            </div>
          </>
        )}

        {reply.route && (
          <button
            type="button"
            onClick={() => showOnMap(reply.route!.to, reply.route!.from)}
            className="flex w-full items-center gap-2.5 border-t border-line px-4 py-3 text-left leading-snug font-semibold transition-colors hover:bg-mist"
          >
            <MapPinIcon size={18} weight="fill" className="shrink-0" />
            <span>
              {PLACE[reply.route.from].name} to {PLACE[reply.route.to].name}
              <span className="font-medium text-mute">, {walk(reply.route.from, reply.route.to).minutes} min. Show on map</span>
            </span>
          </button>
        )}

        {reply.link && (
          <div className="px-4 pb-4">
            <ButtonLink size="sm" look="line" href={reply.link.href} {...(reply.link.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
              {reply.link.label}
            </ButtonLink>
          </div>
        )}
      </div>

      {latest && reply.next && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {reply.next.map((n) => (
            <button key={n} type="button" onClick={() => onAsk(n)} className="min-h-10 rounded-[3px] border border-current/45 px-3 py-1.5 leading-tight font-medium transition-colors hover:border-current">
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Assistant() {
  const { items } = useFestival();
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, from: "rangu", reply: { text: "Namaste! Ask me what’s on, where to eat or how to get somewhere.", next: QUESTIONS.slice(0, 3) } },
  ]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [tone, setTone] = useState<StrandId>("art");
  const memory = useRef<Memory>({ strands: [] });
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    const el = log.current;
    if (el && messages.length > 1) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || thinking) return;
    setDraft("");
    setMessages((m) => [...m, { id: nextId.current++, from: "you", text: question }]);
    setThinking(true);
    const reply = await ask(question, items, memory.current);
    if (reply.memory) memory.current = reply.memory;
    if (reply.tone) setTone(reply.tone);
    setMessages((m) => [...m, { id: nextId.current++, from: "rangu", reply }]);
    setThinking(false);
  };

  const strand = STRAND[tone];

  return (
    <section id="ask" aria-labelledby="ask-title" className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="px-4 pt-16 pb-8 md:px-8 md:py-28">
        <Title className="lg:text-[6.3vw]">
          <span id="ask-title">Ask Rangu</span>
        </Title>
        <p className="mt-5 max-w-[30rem] text-lg leading-snug text-mute md:mt-7 md:text-xl md:leading-snug">
          Ask in your own words and it looks up the timetable, the menus and the map for you, then changes colour to match the answer.
        </p>
        <ul className="mt-10 hidden max-w-[34rem] lg:block">
          {QUESTIONS.map((question) => (
            <li key={question} className="border-t border-line last:border-b">
              <button
                type="button"
                onClick={() => send(question)}
                disabled={thinking}
                className="w-full py-3.5 text-left text-xl leading-snug font-medium transition-[font-stretch] duration-500 ease-widen font-stretch-90% hover:font-stretch-105%"
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex h-[38rem] flex-col transition-colors duration-700 md:h-[46rem] lg:sticky lg:top-16 lg:h-[min(54rem,calc(100svh-4rem))]" style={{ backgroundColor: strand.hex, color: strand.on }}>
        <div ref={log} role="log" aria-live="polite" data-lenis-prevent className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-6 pb-4 md:px-8 md:pt-10">
          <p className="mb-auto pb-6 text-[clamp(4.5rem,11vw,10rem)] leading-[1] font-semibold tracking-tight" aria-label="Rangu">
            Rangu
          </p>
          {messages.map((m, i) =>
            m.from === "you" ? (
              <p key={m.id} className="max-w-[85%] self-end bg-ink px-4 py-3 leading-snug text-white">
                {m.text}
              </p>
            ) : (
              <Answer key={m.id} reply={m.reply} onAsk={send} latest={i === messages.length - 1} />
            ),
          )}
          {thinking && (
            <div className="flex h-11 w-20 shrink-0 items-center justify-center gap-1.5 bg-white" aria-label="Rangu is looking that up">
              {[0, 1, 2].map((n) => (
                <span key={n} className="animate-blink h-5 w-1.5" style={{ background: strand.hex, animationDelay: `${n * 140}ms` }} />
              ))}
            </div>
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
          className="flex gap-2 px-4 pt-2 pb-4 md:px-8 md:pb-8"
        >
          <label className="flex-1">
            <span className="sr-only">Ask a question</span>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about events, food or directions"
              enterKeyHint="send"
              autoComplete="off"
              className="h-13 w-full rounded-[3px] bg-white px-4 text-ink outline-offset-2 outline-current placeholder:text-mute"
            />
          </label>
          <button type="submit" disabled={!draft.trim() || thinking} aria-label="Send" className="grid size-13 shrink-0 place-items-center rounded-[3px] bg-ink text-white transition-opacity disabled:opacity-50">
            <ArrowUpIcon size={22} weight="bold" />
          </button>
        </form>
      </div>
    </section>
  );
}
