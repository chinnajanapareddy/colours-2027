import { PaperPlaneRightIcon } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { ErrorBlock } from "@/components/StatusViews";
import { useApp } from "@/lib/appContext";
import { Link } from "@/lib/router";
import { askAgent, getProvidersHealth, streamAgent, type AgentReply } from "@/services/api/ai";
import { cn } from "@/utils/cn";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  reply?: AgentReply;
}

function formatMessageText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
      : part,
  );
}

export default function AskPage() {
  const { showToast } = useApp();
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);

  useEffect(() => {
    getProvidersHealth()
      .then((h) => setConnected(h.ai.connected))
      .catch(() => setConnected(false));
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setError(null);
    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const assistantId = `a-${Date.now()}`;
    const history = turns.slice(-8).map((t) => ({ role: t.role, content: t.content }));

    setTurns((prev) => [...prev, userTurn, { id: assistantId, role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);

    try {
      let streamed = "";
      const done = await streamAgent(
        "chat",
        { message: trimmed, history, conversationId },
        (chunk) => {
          streamed += chunk;
          setTurns((prev) => prev.map((t) => (t.id === assistantId ? { ...t, content: streamed } : t)));
        },
      );
      if (done.conversationId) setConversationId(done.conversationId);
      setTurns((prev) => prev.map((t) => (t.id === assistantId ? { ...t, content: done.reply || streamed, reply: done } : t)));
    } catch {
      try {
        const fallback = await askAgent("chat", { message: trimmed, history, conversationId });
        if (fallback.conversationId) setConversationId(fallback.conversationId);
        setTurns((prev) => prev.map((t) => (t.id === assistantId ? { ...t, content: fallback.reply, reply: fallback } : t)));
      } catch (err) {
        const msg = err instanceof Error ? err.message : "AI request failed.";
        setError(msg);
        showToast(msg);
        setTurns((prev) => prev.filter((t) => t.id !== assistantId));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-art">COLOURS ’27 Festival Assistant</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">Ask COLOURS AI</h1>
        </div>
        <span className={cn("rounded-[3px] px-3 py-1.5 text-xs font-bold", connected ? "bg-sport/15 text-sport" : "bg-mist text-mute")}>
          {connected === null ? "Checking AI…" : connected ? "AI Provider Connected" : "AI Provider Offline (503)"}
        </span>
      </header>

      {error && <div className="mt-4"><ErrorBlock message={error} onRetry={() => setError(null)} /></div>}

      <div className="mt-6 flex min-h-[26rem] flex-col rounded-[4px] border border-line bg-white">
        <div className="flex-1 space-y-4 p-5">
          {turns.length === 0 && (
            <div className="space-y-3 py-8 text-center">
              <p className="font-semibold text-ink">Ask anything about events, food stalls, prices, or the festival:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  "When is COLOURS 2027?",
                  "Recommend spicy food under ₹150",
                  "Where is Stall 002?",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="h-10 rounded-[3px] border border-line px-3.5 text-xs font-semibold hover:border-ink"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((turn) => (
            <div key={turn.id} className={cn("flex flex-col", turn.role === "user" ? "items-end" : "items-start")}>
              <div
                className={cn(
                  "max-w-2xl rounded-[4px] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap",
                  turn.role === "user" ? "bg-ink text-white" : "border border-line bg-mist/60 text-ink",
                )}
              >
                {turn.content ? formatMessageText(turn.content) : (busy ? "Thinking…" : "")}
              </div>

              {turn.reply?.cards && turn.reply.cards.length > 0 && (
                <div className="mt-2 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                  {turn.reply.cards.map((card) => (
                    <div key={card.id} className="rounded-[4px] border border-line bg-white p-3 text-xs">
                      <p className="font-semibold text-ink">{card.title}</p>
                      {card.subtitle && <p className="mt-0.5 text-mute">{card.subtitle}</p>}
                      <div className="mt-2 flex gap-2">
                        {card.stallId && <Link to={`/stalls/${encodeURIComponent(card.stallId)}`} className="font-semibold text-art underline">View Stall</Link>}
                        {card.eventId && <Link to={`/events/${encodeURIComponent(card.eventId)}`} className="font-semibold text-art underline">View Event</Link>}
                        {card.locationId && <Link to={`/map?location=${encodeURIComponent(card.locationId)}`} className="font-semibold text-sport underline">View on Map</Link>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {turn.reply?.actions && turn.reply.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {turn.reply.actions.map((act, idx) => (
                    <Link
                      key={idx}
                      to={act.locationId ? `/map?location=${encodeURIComponent(act.locationId)}` : act.stallId ? `/stalls/${encodeURIComponent(act.stallId)}` : "/map"}
                      className="inline-flex h-9 items-center rounded-[3px] border border-ink/25 px-3 text-xs font-semibold hover:border-ink"
                    >
                      {act.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-line p-3">
          <label htmlFor="ask-input" className="sr-only">Ask COLOURS AI</label>
          <input
            id="ask-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about events, food prices, stalls, or the festival…"
            className="h-12 min-w-0 flex-1 rounded-[3px] border border-line px-3 text-sm outline-none focus:border-ink sm:px-4"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-[3px] bg-ink px-3.5 text-sm font-semibold text-white hover:bg-soot disabled:opacity-40 sm:px-5"
          >
            <PaperPlaneRightIcon size={17} weight="bold" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
