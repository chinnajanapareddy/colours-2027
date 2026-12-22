import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { menuItems, stallById, stallMatches, stallNumber, stalls, CATEGORY_COLOURS } from "@/data";
import { navigate, setQuery, useLocation, Link } from "@/lib/router";
import { AGENTS, AgentNotConnectedError, aiConnected, askAgent, type AgentCard, type AgentId, type AgentMeta } from "@/services/agents";
import { ResponseCards } from "@/components/ai/ResponseCards";
import { DishCard } from "@/components/cards";
import { DayPlanner } from "@/components/plan/DayPlanner";
import { PlanView } from "@/components/plan/PlanView";
import { Icon } from "@/components/ui/Icon";
import { TypingDots } from "@/components/ui/glass";
import { BrushDivider, Button, Chip } from "@/components/ui/primitives";
import { usePWA } from "@/lib/pwa";
import { cn } from "@/utils/cn";

interface Msg {
  id: number;
  role: "user" | "assistant" | "system" | "error";
  text: string;
  cards?: AgentCard[];
  stallIds?: string[];
  links?: { to: string; label: string }[];
  retry?: string;
}

let uid = 0;

export default function AIPage() {
  const { query } = useLocation();
  const agentId = (AGENTS.find((a) => a.id === query.get("agent"))?.id ?? "chat") as AgentId;
  const agent = AGENTS.find((a) => a.id === agentId)!;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-nav text-[var(--text)] lg:pb-10">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#5E0F22] via-[#7A162E] to-[#3B1714] pt-5 text-white sm:pt-7">
        <div aria-hidden="true" className="pointer-events-none absolute -left-20 top-0 size-72 rounded-full bg-[#E87A24]/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 size-72 rounded-full bg-[#D4A548]/15 blur-3xl" />
        <div className="wrap relative pb-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow mb-0.5 text-[var(--gold)]">COLOURS AI</p>
              <h1 className="display-bold text-2xl text-white sm:text-4xl">
                ASK. DISCOVER. <span className="text-[var(--gold)]">FEAST.</span>
              </h1>
            </div>
            <StatusPill />
          </div>

          <div role="tablist" aria-label="AI agents" className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
            {AGENTS.map((a) => {
              const active = a.id === agentId;
              return (
                <button
                  key={a.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setQuery({ agent: a.id })}
                  className={cn(
                    "tap flex min-w-[9.5rem] shrink-0 snap-start items-center gap-2.5 rounded-2xl border p-2.5 text-left backdrop-blur-md transition-all sm:min-w-0",
                    active
                      ? "border-[#FFC928] bg-[var(--glass-bg-strong)] text-[var(--text)] shadow-lg"
                      : "border-white/20 bg-white/10 text-[#FFF8E9] hover:bg-white/18",
                  )}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", a.colour, a.text)}>
                    <Icon name={a.icon} size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.58rem] font-bold uppercase tracking-wider opacity-70">{a.tagline}</span>
                    <span className="block truncate font-display text-sm uppercase leading-tight">
                      {a.name.replace(" Agent", "")}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <BrushDivider fill="var(--bg)" className="-mt-4" />
      </div>

      <div className="wrap pt-5">
        {agentId === "dayplan" ? <DayPlanAgent /> : <ChatAgent key={agentId} agent={agent} />}
      </div>
    </div>
  );
}

function StatusPill() {
  const { online } = usePWA();
  const active = online && aiConnected;
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-[#241A16]/55 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur" role="status">
      <span className={cn("size-2 rounded-full", active ? "bg-[var(--gold)]" : "bg-[var(--primary)]")} />
      {!online ? "Internet connection required" : aiConnected ? "Multi-agent backend live" : "Backend offline"}
    </p>
  );
}

function DayPlanAgent() {
  return (
    <div className="grid gap-6 pb-6 lg:grid-cols-[26rem_1fr]">
      <div>
        <DayPlanner onDone={() => document.getElementById("ai-plan")?.scrollIntoView({ behavior: "smooth" })} />
      </div>
      <div id="ai-plan" className="card-fest min-w-0 scroll-mt-24 p-5 sm:p-6">
        <h2 className="display-bold mb-4 text-2xl sm:text-3xl">Your itinerary</h2>
        <PlanView />
      </div>
    </div>
  );
}

function ChatAgent({ agent }: { agent: AgentMeta }) {
  const { online } = usePWA();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [conversationId, setConversationId] = useState<string>();
  const [budget, setBudget] = useState<number | null>(null);
  const [diet, setDiet] = useState<"any" | "veg" | "nonveg">("any");
  const logRef = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el && (msgs.length > 0 || pending)) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, pending]);
  useEffect(() => () => abort.current?.abort(), []);

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || pending) return;
    setText("");
    setMsgs((m) => [...m, { id: ++uid, role: "user", text: message }]);
    setPending(true);
    abort.current = new AbortController();
    try {
      const history = msgs
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-10)
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.text }));
      const previousCards = [...msgs].reverse().find((m) => m.role === "assistant" && m.cards?.length)?.cards ?? [];
      const res = await askAgent(
        {
          agent: agent.id,
          message,
          history,
          conversationId,
          context: {
            budget,
            diet,
            selectedStallId: null,
            previousResultIds: previousCards.map((card) => `${card.type}:${card.id}`).slice(0, 8),
          },
        },
        abort.current.signal,
      );
      setConversationId(res.conversationId);
      setMsgs((m) => [...m, { id: ++uid, role: "assistant", text: res.reply, cards: res.cards, stallIds: res.stallIds }]);
    } catch (e) {
      if (e instanceof AgentNotConnectedError) {
        const q = encodeURIComponent(message);
        setMsgs((m) => [
          ...m,
          {
            id: ++uid,
            role: "system",
            text: `The ${agent.name} isn’t connected right now. Explore live festival data directly:`,
            links:
              agent.id === "map"
                ? [{ to: `/map?q=${q}`, label: "Search the map" }]
                : [
                    { to: `/stalls?q=${q}`, label: "Search stalls" },
                    { to: `/stalls?view=dishes&q=${q}`, label: "Search dishes" },
                  ],
          },
        ]);
      } else if ((e as Error).name !== "AbortError") {
        setMsgs((m) => [...m, { id: ++uid, role: "error", text: e instanceof Error ? e.message : "Something went wrong.", retry: message }]);
      }
    } finally {
      setPending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(text);
  };

  return (
    <div className="grid gap-5 pb-6 lg:grid-cols-[1fr_22rem]">
      <section
        aria-label={`${agent.name} conversation`}
        className="glass-white flex h-[calc(100dvh-23.5rem)] min-h-[16rem] flex-col overflow-hidden rounded-3xl lg:h-[34rem]"
      >
        <header className="flex items-center gap-2.5 bg-[#241A16] px-4 py-2.5 text-white">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", agent.colour, agent.text)}>
            <Icon name={agent.icon} size={15} />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold leading-tight">{agent.name}</h2>
            <p className="truncate text-[11px] text-[#FFF6DE]/75">{agent.blurb}</p>
          </div>
        </header>

        <div ref={logRef} className="flex-1 space-y-2.5 overflow-y-auto bg-[var(--bg)] p-3.5 sm:p-4" role="log" aria-live="polite">
          {msgs.length === 0 && (
            <div className="animate-rise">
              <div className="max-w-[88%] rounded-xl rounded-tl-sm border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--text)]">
                Welcome to the <strong className="text-[var(--primary)]">{agent.name}</strong>! {agent.blurb}
              </div>
              {!online && (
                <p className="mt-2.5 flex max-w-[92%] gap-2 rounded-xl border border-[#D94332]/30 bg-[var(--bg)] p-2.5 text-xs font-medium text-[var(--primary)]">
                  <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" />
                  You&apos;re offline! AI assistants require an internet connection to query live festival data.
                </p>
              )}
              {online && !aiConnected && (
                <p className="mt-2.5 flex max-w-[92%] gap-2 rounded-xl border border-dashed border-[var(--primary)]/40 bg-[var(--surface)] p-2.5 text-xs text-[var(--text-muted)]">
                  <Icon name="info" size={15} className="mt-0.5 shrink-0 text-[var(--orange)]" />
                  The interface is ready; connect the backend URL or AI keys to enable live responses.
                </p>
              )}
              <p className="mb-1.5 mt-4 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Try asking</p>
              <div className="flex flex-wrap gap-1.5">
                {agent.starters.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="tap min-h-8 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-left text-xs font-medium text-[var(--text)] transition hover:border-[var(--primary)] hover:bg-[var(--gold)]/20"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {msgs.map((m) => (
            <Bubble key={m.id} m={m} onRetry={send} />
          ))}
          {pending && (
            <div className="animate-rise inline-flex items-center gap-2 rounded-2xl border border-white/85 bg-[var(--glass-bg-strong)] px-3.5 py-2.5 shadow-sm" aria-label="Assistant is typing">
              <TypingDots />
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-2.5">
          <label htmlFor="ai-input" className="sr-only">
            Message {agent.name}
          </label>
          <input
            id="ai-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={agent.id === "map" ? "Ask for a stall or route…" : "Ask about food, stalls, offers…"}
            enterKeyHint="send"
            autoComplete="off"
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:border-[var(--primary)] focus:outline-none"
          />
          <Button type="submit" tone="tomato" className="size-10 shrink-0 !rounded-xl !px-0" aria-label="Send message" disabled={!text.trim() || pending}>
            <Icon name="send" size={15} />
          </Button>
        </form>
      </section>

      <aside className="space-y-4">
        {agent.id === "recommend" && <RecommendPanel budget={budget} setBudget={setBudget} diet={diet} setDiet={setDiet} />}
        {agent.id === "map" && <MapPanel />}
        {agent.id === "chat" && <ChatPanel />}
      </aside>
    </div>
  );
}

function Bubble({ m, onRetry }: { m: Msg; onRetry: (t: string) => void }) {
  if (m.role === "user") {
    return (
      <div className="animate-pop flex justify-end">
        <p className="max-w-[85%] rounded-xl rounded-tr-sm bg-[var(--primary)] px-3.5 py-2 text-[13px] font-medium text-white">{m.text}</p>
      </div>
    );
  }
  const tone = m.role === "error" ? "border-[#D94332]/35 bg-[var(--primary)]/10" : "border-[var(--border)] bg-[var(--surface)]";
  return (
    <div className="animate-pop max-w-[90%]">
      <div className={cn("rounded-xl rounded-tl-sm border px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--text)]", tone)} role={m.role === "error" ? "alert" : undefined}>
        <p className="whitespace-pre-wrap">{m.text}</p>
        {m.stallIds && m.stallIds.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {m.stallIds.map((id) => {
              const s = stallById(id);
              return s ? (
                <Link key={id} to={`/stalls/${id}`} className="tap inline-flex min-h-8 items-center gap-1 rounded-full bg-[var(--primary)] px-3 text-xs font-bold text-white hover:bg-[var(--primary)]">
                  <Icon name="store" size={12} /> {s.name}
                </Link>
              ) : null;
            })}
          </div>
        )}
        {m.cards && <ResponseCards cards={m.cards} />}
        {m.links && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {m.links.map((l) => (
              <Button key={l.to} to={l.to} tone="tomato" size="sm" iconRight="arrow">
                {l.label}
              </Button>
            ))}
          </div>
        )}
        {m.retry && (
          <Button tone="mustard" size="sm" icon="refresh" className="mt-2.5" onClick={() => onRetry(m.retry!)}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

function PanelShell({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="card-fest p-5">
      <h3 className="font-display text-xl uppercase leading-none text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 text-xs text-[var(--text-muted)]">{note}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function RecommendPanel({
  budget,
  setBudget,
  diet,
  setDiet,
}: {
  budget: number | null;
  setBudget: (b: number | null) => void;
  diet: "any" | "veg" | "nonveg";
  setDiet: (d: "any" | "veg" | "nonveg") => void;
}) {
  const picks = useMemo(
    () =>
      menuItems
        .filter((m) => m.available && (diet === "any" || m.diet === diet) && (!budget || m.price <= budget))
        .sort((a, b) => Number(!!b.popular) - Number(!!a.popular) || a.price - b.price)
        .slice(0, 3),
    [budget, diet],
  );
  return (
    <PanelShell title="Budget & Taste" note="Filters passed as context to the Food Recommendation Agent.">
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Budget">
        {[50, 100, 150, 250].map((b) => (
          <Chip key={b} active={budget === b} tone="orange" onClick={() => setBudget(budget === b ? null : b)}>
            Under ₹{b}
          </Chip>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Diet">
        <Chip active={diet === "any"} tone="mustard" onClick={() => setDiet("any")}>Any</Chip>
        <Chip active={diet === "veg"} tone="mustard" onClick={() => setDiet("veg")}>Veg</Chip>
        <Chip active={diet === "nonveg"} tone="tomato" onClick={() => setDiet("nonveg")}>Non-veg</Chip>
      </div>
      <div className="space-y-4">
        {picks.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No dishes in that range.</p> : picks.map((m) => <DishCard key={m.id} item={m} />)}
      </div>
      <Button to={`/stalls?view=dishes${budget ? `&budget=${budget}` : ""}${diet !== "any" ? `&diet=${diet}` : ""}`} tone="tomato" block className="mt-4" iconRight="arrow">
        See all matching dishes
      </Button>
    </PanelShell>
  );
}

function MapPanel() {
  const [q, setQ] = useState("");
  const list = stalls.filter((s) => stallMatches(s, q)).slice(0, 7);
  return (
    <PanelShell title="Find a Stall" note="Open official stall details. Stall-specific map positions are pending approved mapping.">
      <label htmlFor="map-agent-q" className="sr-only">
        Search stalls
      </label>
      <input
        id="map-agent-q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Stall, dish or number…"
        className="mb-3 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:border-[var(--primary)] focus:outline-none"
      />
      <ul className="space-y-2">
        {list.map((s) => {
          const col = CATEGORY_COLOURS[s.categoryIds[0]];
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => navigate(`/stalls/${s.id}`)}
                className="tap flex min-h-12 w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-2 text-left text-[var(--text)] transition hover:border-[var(--primary)]"
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-xl text-xs font-bold"
                  style={{ background: col?.hex ?? "#F28C28", color: col?.fg.includes("text-white") ? "#ffffff" : "#241A16" }}
                >
                  {stallNumber(s)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{s.name}</span>
                <Icon name="arrow" size={16} className="text-[var(--primary)]" />
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="text-sm text-[var(--text-muted)]">No stalls match.</li>}
      </ul>
    </PanelShell>
  );
}

function ChatPanel() {
  const shortcuts: [string, string, "search" | "tag" | "map" | "calendar"][] = [
    ["Find momos", "/stalls?q=momos", "search"],
    ["Today’s offers", "/offers", "tag"],
    ["Open the map", "/map", "map"],
    ["Plan my day", "/ai?agent=dayplan", "calendar"],
  ];
  return (
    <PanelShell title="Quick Shortcuts" note="Jump directly to festival features.">
      <ul className="grid grid-cols-2 gap-2.5">
        {shortcuts.map(([label, to, icon]) => (
          <li key={label}>
            <Link to={to} className="tap flex min-h-24 flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-sm font-bold text-[var(--text)] transition hover:border-[var(--primary)]">
              <Icon name={icon} size={19} className="text-[var(--primary)]" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}
