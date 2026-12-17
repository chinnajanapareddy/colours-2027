import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { stallById } from "@/data";
import { Link, useLocation } from "@/lib/router";
import { usePWA } from "@/lib/pwa";
import { AGENTS, AgentNotConnectedError, aiConnected, askAgent, type AgentId } from "@/services/agents";
import { Icon } from "@/components/ui/Icon";
import { TypingDots } from "@/components/ui/glass";
import { cn } from "@/utils/cn";

interface ChatMsg {
  id: number;
  role: "user" | "assistant" | "error";
  text: string;
  stallIds?: string[];
}

let nextId = 1;

const COMPACT_AGENTS = AGENTS.filter((a) => a.id !== "dayplan");

function formatRichText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-bold text-[#65152D]">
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
        .map((m) => ({ role: m.role, content: m.text }));
      const res = await askAgent({ agent: agentId, message, history }, abortRef.current.signal);
      setMsgs((m) => [...m, { id: nextId++, role: "assistant", text: res.reply, stallIds: res.stallIds }]);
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
          <header className="glass-dark flex items-center justify-between gap-2 px-3.5 py-2.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#F0449B] via-[#E94336] to-[#FF8A25] text-white shadow-sm ring-1 ring-white/40">
                <Icon name="sparkle" size={13} />
                <span className={cn("absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-[#17151B]", online && aiConnected ? "bg-emerald-400" : "bg-amber-400")} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold tracking-wide text-white">COLOURS AI</p>
                <p className="truncate text-[10px] text-[#FFF8E9]/70">
                  {!online ? "Offline" : aiConnected ? "Gemini Live Concierge" : "Ready"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                to={`/ai?agent=${agentId}`}
                onClick={() => setOpen(false)}
                className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-[#FFC928] transition hover:bg-white/20"
              >
                Expand
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="grid size-7 place-items-center rounded-full text-[#FFF8E9]/80 transition hover:bg-white/15 hover:text-white"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          </header>

          {/* Frosted Mode Pills */}
          <div className="flex gap-1 border-b border-[#17151B]/8 bg-white/50 px-2.5 py-1.5 backdrop-blur-sm" role="tablist" aria-label="Switch AI mode">
            {COMPACT_AGENTS.map((a) => {
              const active = a.id === agentId;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAgentId(a.id)}
                  className={cn(
                    "tap rounded-full px-2.5 py-1 text-[10px] font-bold transition",
                    active
                      ? "bg-[#65152D] text-[#FFC928] shadow-sm"
                      : "text-[#6F687A] hover:bg-white/80 hover:text-[#17151B]",
                  )}
                >
                  {a.name.replace(" Agent", "")}
                </button>
              );
            })}
          </div>

          {/* Messages */}
          <div ref={bodyRef} className="min-h-[14rem] flex-1 space-y-2.5 overflow-y-auto bg-[#FFF8E9]/45 p-3 sm:h-[18rem]" role="log" aria-live="polite">
            {msgs.length === 0 && (
              <div className="animate-rise space-y-2">
                <p className="rounded-2xl border border-white/80 bg-white/90 px-3 py-2 text-xs leading-relaxed text-[#17151B] shadow-sm">
                  Ask <strong className="text-[#65152D]">{agent.name}</strong> about food, games, verified ₹ prices, or walking directions.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {agent.starters.slice(0, 3).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="tap rounded-full border border-[#17151B]/10 bg-white/85 px-2.5 py-1 text-left text-[11px] font-semibold text-[#17151B] shadow-sm transition hover:border-[#F0449B]"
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
                  <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#65152D] to-[#E94336] px-3 py-1.5 text-xs font-medium text-white shadow-sm">
                    {m.text}
                  </p>
                </div>
              ) : (
                <div
                  key={m.id}
                  className={cn(
                    "animate-rise max-w-[92%] rounded-2xl rounded-tl-sm border px-3 py-2 text-xs leading-relaxed text-[#17151B] shadow-sm",
                    m.role === "error"
                      ? "border-[#E94336]/35 bg-[#E94336]/10"
                      : "border-white/85 bg-white/90",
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
                            to={`/map?stall=${id}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFF8E9] px-2 py-0.5 text-[10px] font-bold text-[#65152D] ring-1 ring-[#65152D]/15"
                          >
                            <Icon name="pin" size={10} /> {s.name}
                          </Link>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              ),
            )}

            {pending && (
              <div className="animate-rise inline-flex items-center gap-2 rounded-2xl border border-white/85 bg-white/90 px-3 py-2 shadow-sm">
                <TypingDots />
              </div>
            )}
          </div>

          {/* Clean Liquid Glass Input */}
          <form onSubmit={onSubmit} className="flex items-center gap-1.5 border-t border-[#17151B]/8 bg-white/75 p-2 backdrop-blur-md">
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
              className="h-9 min-w-0 flex-1 rounded-full border border-[#17151B]/12 bg-white/90 px-3.5 text-xs text-[#17151B] placeholder:text-[#6F687A]/75 focus:border-[#F0449B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || pending}
              aria-label="Send message"
              className="tap grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#F0449B] to-[#E94336] text-white shadow-sm transition hover:brightness-110 disabled:opacity-45"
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
        className="ml-auto grid size-11 place-items-center rounded-full border border-white/50 bg-gradient-to-br from-[#F0449B] via-[#E94336] to-[#FF8A25] text-white shadow-[0_14px_30px_-8px_rgba(240,68,155,0.65)] backdrop-blur-md sm:size-12"
      >
        <Icon name={open ? "close" : "sparkle"} size={18} />
      </motion.button>
    </div>
  );
}
