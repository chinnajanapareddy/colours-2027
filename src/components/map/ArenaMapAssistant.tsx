import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, LoaderCircle, RotateCcw, Send, Sparkles, Square, X } from "lucide-react";
import { aiConnected, streamAgent, type AgentCard } from "@/services/agents";
import { ResponseCards } from "@/components/ai/ResponseCards";
import { stallById } from "@/data";
import { Link } from "@/lib/router";

const PROMPTS = [
  "Where can I find biryani?",
  "Which stalls have vegetarian options?",
  "What food and drinks are available?",
  "Show me the festival games",
];

export function ArenaMapAssistant() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [stallIds, setStallIds] = useState<string[]>([]);
  const [cards, setCards] = useState<AgentCard[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [previousTurn, setPreviousTurn] = useState<{ question: string; answer: string }>();
  const [error, setError] = useState("");
  const [streaming, setStreaming] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function run(question: string) {
    const message = question.trim();
    if (!message || !aiConnected || controller.current) return;

    const previousResultIds = cards.map(card => `${card.type}:${card.id}`).slice(0, 8);
    setOpen(true);
    setQuery(message);
    setAnswer("");
    setStallIds([]);
    setCards([]);
    setError("");
    setStreaming(true);

    const requestController = new AbortController();
    controller.current = requestController;
    try {
      await streamAgent(
        {
          agent: "map",
          message,
          history: previousTurn
            ? [
                { role: "user", content: previousTurn.question },
                { role: "assistant", content: previousTurn.answer },
              ]
            : [],
          conversationId,
          context: { previousResultIds },
        },
        {
          onToken: text => setAnswer(current => current + text),
          onDone: reply => {
            setStallIds(reply.stallIds ?? []);
            setCards(reply.cards ?? []);
            setConversationId(reply.conversationId);
            setPreviousTurn({ question: message, answer: reply.reply });
          },
          onError: generationError => setError(generationError.message),
        },
        requestController.signal,
      );
    } catch (requestError) {
      if (!requestController.signal.aborted) {
        setError(requestError instanceof Error ? requestError.message : "The map assistant could not respond.");
      }
    } finally {
      if (controller.current === requestController) {
        controller.current = null;
        setStreaming(false);
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(query);
  }

  function stop() {
    controller.current?.abort();
  }

  return (
    <div className="arena-map-assistant">
      <button
        type="button"
        className="arena-map-ai-trigger glass"
        aria-expanded={open}
        aria-label={open ? "Close Gemini Map Assistant" : "Open Gemini Map Assistant"}
        onClick={() => setOpen(value => !value)}
      >
        {open ? <X size={18} /> : <Sparkles size={18} />}
        <span>Map AI</span>
      </button>

      {open && (
        <section className="arena-map-ai-panel surface" aria-label="Gemini Map Assistant">
          <div className="arena-map-ai-heading">
            <span className="arena-map-ai-icon"><Bot size={18} /></span>
            <div>
              <h2>Gemini Map Assistant</h2>
              <p>{aiConnected ? "AI endpoint configured" : "AI service is not configured"}</p>
            </div>
            <button type="button" className="round-icon" aria-label="Close assistant" onClick={() => setOpen(false)}>
              <X size={16} />
            </button>
          </div>
          <p className="arena-map-ai-note">
            Answers use festival records. Vendor details are not linked to physical Arena positions until an approved mapping is available.
          </p>

          <form className="arena-map-ai-form" onSubmit={submit}>
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Ask about food, stalls or games"
              aria-label="Ask the Gemini Map Assistant"
              disabled={!aiConnected || streaming}
            />
            {streaming ? (
              <button type="button" aria-label="Stop generation" onClick={stop}><Square size={16} /></button>
            ) : (
              <button type="submit" aria-label="Send question" disabled={!aiConnected || !query.trim()}>
                <Send size={16} />
              </button>
            )}
          </form>

          {!answer && !streaming && !error && (
            <div className="arena-map-ai-prompts">
              {PROMPTS.map(prompt => (
                <button type="button" key={prompt} disabled={!aiConnected} onClick={() => void run(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {(answer || streaming) && (
            <div className="arena-map-ai-answer" aria-live="polite">
              {answer || <span className="arena-map-ai-thinking"><LoaderCircle size={16} />Thinking</span>}
              {streaming && <span className="arena-map-ai-cursor" aria-hidden="true" />}
              {cards.length > 0 && <ResponseCards cards={cards} />}
            </div>
          )}

          {error && (
            <div className="arena-map-ai-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => void run(query)} disabled={streaming}>
                <RotateCcw size={14} /> Retry
              </button>
            </div>
          )}

          {stallIds.length > 0 && (
            <div className="arena-map-ai-links" aria-label="Matching official stall records">
              {stallIds.map(id => {
                const stall = stallById(id);
                return stall ? (
                  <Link key={id} to={`/stalls/${id}`}>
                    View {stall.name}
                  </Link>
                ) : null;
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
