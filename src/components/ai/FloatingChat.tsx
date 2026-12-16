import { useEffect, useRef, useState, type FormEvent } from "react";
import { stallById } from "@/data";
import { Link, useLocation } from "@/lib/router";
import { usePWA } from "@/lib/pwa";
import { AGENTS, AgentNotConnectedError, aiConnected, askAgent, type AgentId } from "@/services/agents";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";

interface ChatMsg {
  id: number;
  role: "user" | "assistant" | "error";
  text: string;
  stallIds?: string[];
}

let nextId = 1;

const COMPACT_AGENTS = AGENTS.filter((a) => a.id !== "dayplan");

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
      {open && (
        <section
          aria-label="COLOURS AI Assistant"
          className="animate-pop mb-2.5 flex w-[calc(100vw-1.5rem)] max-w-[330px] flex-col overflow-hidden rounded-2xl border border-[#241A16]/15 bg-[#FFF6DE] shadow-xl sm:max-w-[350px]"
        >
          {/* Compact header */}
          <header className="flex items-center justify-between gap-2 bg-[#241A16] px-3 py-2 text-white">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#9E2424] text-[#F5B82E]">
                <Icon name="sparkle" size={14} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold leading-tight text-white">COLOURS AI</p>
                <p className="truncate text-[10px] text-[#FFF6DE]/70">
                  {!online ? "Offline" : aiConnected ? "Live festival guide" : "Ready"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                to={`/ai?agent=${agentId}`}
                onClick={() => setOpen(false)}
                className="rounded-md px-1.5 py-1 text-[10px] font-semibold text-[#F5B82E] hover:bg-white/10"
              >
                Full view
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="grid size-7 place-items-center rounded-lg text-[#FFF6DE]/80 hover:bg-white/10 hover:text-white"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          </header>

          {/* Compact agent pills */}
          <div className="flex gap-1 border-b border-[#241A16]/10 bg-white px-2.5 py-1.5" role="tablist" aria-label="Switch AI mode">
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
                    "rounded-full px-2.5 py-1 text-[10px] font-bold transition",
                    active ? "bg-[#9E2424] text-white" : "text-[#78665A] hover:bg-[#FFF6DE]",
                  )}
                >
                  {a.name.replace(" Agent", "")}
                </button>
              );
            })}
          </div>

          {/* Messages */}
          <div ref={bodyRef} className="h-[15.5rem] space-y-2 overflow-y-auto p-3 sm:h-[17.5rem]" role="log" aria-live="polite">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="rounded-xl border border-[#241A16]/10 bg-white px-3 py-2 text-xs leading-relaxed text-[#241A16]">
                  Ask <span className="font-bold text-[#9E2424]">{agent.name}</span> about dishes, prices, offers, or stall directions.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {agent.starters.slice(0, 3).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="rounded-full border border-[#241A16]/12 bg-white px-2.5 py-1 text-left text-[11px] font-medium text-[#241A16] transition hover:border-[#F28C28]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {msgs.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-xl rounded-tr-sm bg-[#9E2424] px-3 py-1.5 text-xs font-medium text-white">
                    {m.text}
                  </p>
                </div>
              ) : (
                <div
                  key={m.id}
                  className={cn(
                    "max-w-[90%] rounded-xl rounded-tl-sm border px-3 py-2 text-xs leading-relaxed text-[#241A16]",
                    m.role === "error" ? "border-[#D94332]/35 bg-[#D94332]/10" : "border-[#241A16]/10 bg-white",
                  )}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {m.stallIds && m.stallIds.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {m.stallIds.map((id) => {
                        const s = stallById(id);
                        return s ? (
                          <Link
                            key={id}
                            to={`/map?stall=${id}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFF6DE] px-2 py-0.5 text-[10px] font-bold text-[#9E2424]"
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
              <p className="inline-block rounded-xl border border-[#241A16]/10 bg-white px-3 py-1.5 text-[11px] text-[#78665A]">
                Thinking…
              </p>
            )}
          </div>

          {/* Small, elegant input */}
          <form onSubmit={onSubmit} className="flex items-center gap-1.5 border-t border-[#241A16]/10 bg-white p-2">
            <label htmlFor="mini-chat-input" className="sr-only">
              Message COLOURS AI
            </label>
            <input
              id="mini-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about food or stalls…"
              enterKeyHint="send"
              autoComplete="off"
              className="h-9 min-w-0 flex-1 rounded-xl border border-[#241A16]/12 bg-[#FFF6DE]/50 px-3 text-xs text-[#241A16] placeholder:text-[#78665A]/70 focus:border-[#F28C28] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || pending}
              aria-label="Send message"
              className="tap grid size-9 shrink-0 place-items-center rounded-xl bg-[#D94332] text-white transition hover:bg-[#9E2424] disabled:opacity-45"
            >
              <Icon name="send" size={14} />
            </button>
          </form>
        </section>
      )}

      {/* Small circular chatbot button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close AI chat" : "Open AI chat"}
        aria-expanded={open}
        className="tap ml-auto grid size-10 place-items-center rounded-full border border-[#F5B82E]/50 bg-[#9E2424] text-white shadow-md transition hover:scale-105 hover:bg-[#7d1b1b] sm:size-11"
      >
        <Icon name={open ? "close" : "sparkle"} size={18} />
      </button>
    </div>
  );
}
