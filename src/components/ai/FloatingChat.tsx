import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { stallById } from "@/data";
import { Link, useLocation } from "@/lib/router";
import { usePWA } from "@/lib/pwa";
import { AGENTS, AgentNotConnectedError, aiConnected, askAgent, type AgentCard, type AgentId } from "@/services/agents";
import { ResponseCards } from "@/components/ai/ResponseCards";
import { Icon } from "@/components/ui/Icon";
import { TypingDots } from "@/components/ui/glass";
import { cn } from "@/utils/cn";

interface ChatMsg {
  id: number;
  role: "user" | "assistant" | "error";
  text: string;
  cards?: AgentCard[];
  stallIds?: string[];
}

let nextId = 1;

const COMPACT_AGENTS = AGENTS.filter((a) => a.id !== "dayplan");

function formatRichText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-bold text-[var(--primary)]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

export function FloatingChat() {
  const { path } = useLocation();
  const { online } = usePWA();
  const [open, setOpen] = useState(false);
  const [agentId, setAgentId] = useState<AgentId>("chat");
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [conversationId, setConversationId] = useState<string>();
  const bodyRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (el && (msgs.length > 0 || pending)) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, pending, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (path === "/ai") return null;

  const agent = AGENTS.find((a) => a.id === agentId) ?? AGENTS[0];

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || pending) return;
    setInput("");
    setMsgs((m) => [...m, { id: nextId++, role: "user", text: message }]);
    setPending(true);
    abortRef.current = new AbortController();
    try {
      const history = msgs
        .filter((m): m is ChatMsg & { role: "user" | "assistant" } => m.role === "user" || m.role === "assistant")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.text }));
      const previousCards = [...msgs].reverse().find((m) => m.role === "assistant" && m.cards?.length)?.cards ?? [];
      const res = await askAgent({
        agent: agentId,
        message,
        history,
        conversationId,
        context: { previousResultIds: previousCards.map((card) => `${card.type}:${card.id}`).slice(0, 8) },
      }, abortRef.current.signal);
      setConversationId(res.conversationId);
      setMsgs((m) => [...m, { id: nextId++, role: "assistant", text: res.reply, cards: res.cards, stallIds: res.stallIds }]);
    } catch (err) {
      if (err instanceof AgentNotConnectedError) {
        setMsgs((m) => [
          ...m,
          { id: nextId++, role: "error", text: "AI backend not connected yet. Try Browse Stalls or Ground Map." },
        ]);
      } else if ((err as Error).name !== "AbortError") {
        setMsgs((m) => [
          ...m,
          { id: nextId++, role: "error", text: err instanceof Error ? err.message : "Could not reach AI assistant." },
        ]);
      }
    } finally {
      setPending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  return (
    <div className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] right-3 z-40 sm:right-4 lg:bottom-5 lg:right-5">
      <AnimatePresence>
        {open && (
          <motion.section
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            aria-label="COLOURS AI Assistant"
            className="glass-white mb-2.5 flex max-h-[70dvh] w-[calc(100vw-1.5rem)] max-w-[338px] origin-bottom-right flex-col overflow-hidden rounded-3xl sm:max-w-[365px]"
          >
          {/* Compact Liquid Glass Header */}
          <header className="glass-burgundy flex items-center justify-between gap-2 px-3.5 py-2.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#7A162E] via-[#9B203D] to-[#E87A24] text-white shadow-sm ring-1 ring-white/40">
                <Icon name="sparkle" size={13} />
                <span className={cn("absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-[#17151B]", online && aiConnected ? "bg-emerald-400" : "bg-amber-400")} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold tracking-wide text-white">COLOURS AI</p>
                <p className="truncate text-[10px] text-[var(--text-muted)]">
                  {!online ? "Offline" : aiConnected ? "Gemini Live Concierge" : "Ready"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                to={`/ai?agent=${agentId}`}
                onClick={() => setOpen(false)}
                className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-[var(--gold)] transition hover:bg-white/20"
              >
                Expand
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="grid size-7 place-items-center rounded-full text-[var(--text-muted)] transition hover:bg-white/15 hover:text-white"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          </header>

          {/* Frosted Mode Pills */}
          <div className="flex gap-1 border-b border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 backdrop-blur-sm" role="tablist" aria-label="Switch AI mode">
            {COMPACT_AGENTS.map((a) => {
              const active = a.id === agentId;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (agentId !== a.id) setConversationId(undefined);
                    setAgentId(a.id);
                  }}
                  className={cn(
                    "tap rounded-full px-2.5 py-1 text-[10px] font-bold transition",
                    active
                      ? "bg-[var(--primary)] text-[var(--gold)] shadow-sm"
                      : "text-[var(--text-muted)] hover:bg-white/80 hover:text-[var(--text)]",
                  )}
                >
                  {a.name.replace(" Agent", "")}
                </button>
              );
            })}
          </div>

          {/* Messages */}
          <div ref={bodyRef} className="min-h-[14rem] flex-1 space-y-2.5 overflow-y-auto bg-[var(--bg)] p-3 sm:h-[18rem]" role="log" aria-live="polite">
            {msgs.length === 0 && (
              <div className="animate-rise space-y-2">
                <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs leading-relaxed text-[var(--text)] shadow-sm">
                  Ask <strong className="text-[var(--primary)]">{agent.name}</strong> about food, games, verified ₹ prices, or walking directions.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {agent.starters.slice(0, 3).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="tap rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-left text-[11px] font-semibold text-[var(--text)] shadow-sm transition hover:border-[var(--primary)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {msgs.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="animate-rise flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#7A162E] to-[#9B203D] px-3 py-1.5 text-xs font-medium text-white shadow-sm">
                    {m.text}
                  </p>
                </div>
              ) : (
                <div
                  key={m.id}
                  className={cn(
                    "animate-rise max-w-[92%] rounded-2xl rounded-tl-sm border px-3 py-2 text-xs leading-relaxed text-[var(--text)] shadow-sm",
                    m.role === "error"
                      ? "border-[#E94336]/35 bg-[#E94336]/10"
                      : "border-[var(--border)] bg-[var(--surface)]",
                  )}
                >
                  <p className="whitespace-pre-wrap">{formatRichText(m.text)}</p>
                  {m.stallIds && m.stallIds.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {m.stallIds.map((id) => {
                        const s = stallById(id);
                        return s ? (
                          <Link
                            key={id}
                            to={`/stalls/${id}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)] ring-1 ring-[#65152D]/15"
                          >
                            <Icon name="store" size={10} /> {s.name}
                          </Link>
                        ) : null;
                      })}
                    </div>
                  )}
                  {m.cards && <ResponseCards cards={m.cards} />}
                </div>
              ),
            )}

            {pending && (
              <div className="animate-rise inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-sm">
                <TypingDots />
              </div>
            )}
          </div>

          {/* Clean Liquid Glass Input */}
          <form onSubmit={onSubmit} className="flex items-center gap-1.5 border-t border-[var(--border)] bg-[var(--surface)] p-2 backdrop-blur-md">
            <label htmlFor="mini-chat-input" className="sr-only">
              Message COLOURS AI
            </label>
            <input
              id="mini-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about food, games or map…"
              enterKeyHint="send"
              autoComplete="off"
              className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || pending}
              aria-label="Send message"
              className="tap grid size-9 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-white shadow-sm transition hover:brightness-110 disabled:opacity-45"
            >
              <Icon name="send" size={14} />
            </button>
          </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Compact Liquid Glass Floating Chatbot Orb */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close AI chat" : "Open AI chat"}
        aria-expanded={open}
        className="ml-auto grid size-11 place-items-center rounded-full border border-white/50 bg-gradient-to-br from-[#7A162E] via-[#9B203D] to-[#E87A24] text-white shadow-[0_14px_30px_-8px_rgba(122,22,46,0.52)] backdrop-blur-md sm:size-12"
      >
        <Icon name={open ? "close" : "sparkle"} size={18} />
      </motion.button>
    </div>
  );
}
