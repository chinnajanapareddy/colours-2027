import type { PlanItem } from "@/lib/plan";

/**
 * COLOURS AI — frontend integration layer.
 *
 * The UI talks to the multi-agent backend only through this module. Nothing here
 * fabricates answers: if no backend URL is configured, calls reject with
 * `AgentNotConnectedError` and the UI shows an honest "not connected" state.
 *
 * Expected backend contract (adjust here only — components never call fetch directly):
 *   POST {BASE}/agents/{agent}      body: AgentRequest   →  AgentReply
 *   POST {BASE}/agents/dayplan/plan body: DayPlanRequest →  DayPlanReply
 *
 * BASE is read (never written) from `VITE_COLOURS_AI_URL`.
 */

export type AgentId = "chat" | "recommend" | "map" | "dayplan";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AgentRequest {
  agent: AgentId;
  message: string;
  history: ChatTurn[];
  conversationId?: string;
  context?: {
    budget?: number | null;
    diet?: "veg" | "nonveg" | "any";
    selectedStallId?: string | null;
    date?: string;
    previousResultIds?: string[];
  };
}

export type AgentCard =
  | {
      type: "event";
      id: string;
      title: string;
      section: "sports" | "culturals" | "creo" | "general";
      description?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      timingConfirmed: boolean;
      feeInfo?: string;
      registrationDeadline?: string;
      eligibility?: string;
      venue: string;
      image?: string;
      mapLocationId?: string;
    }
  | {
      type: "food";
      id: string;
      stallId: string;
      stallName: string;
      stallNumber: string;
      dishName: string;
      price: number;
      diet: string;
      category?: string;
      offer?: { title: string; price: number };
      mapUnavailableReason?: string;
    }
  | {
      type: "location";
      id: string;
      name: string;
      description?: string;
      venue?: string;
      mapLocationId?: string;
      mapUnavailableReason?: string;
    };

export interface AgentAction {
  type: "OPEN_MAP";
  label: string;
  locationId: string;
}

export interface AgentReply {
  reply: string;
  type?: "general" | "events" | "food" | "location";
  cards?: AgentCard[];
  actions?: AgentAction[];
  /** Stall ids the agent wants highlighted / linked. */
  stallIds?: string[];
  /** Menu item ids the agent recommends. */
  dishIds?: string[];
  conversationId?: string;
}
export interface DayPlanRequest {
  date: string;
  arrive: string;
  depart: string;
  budgetPerPerson: number | null;
  groupSize: number;
  diet: "veg" | "nonveg" | "any";
  foodPreferences: string[];
  activityPreferences: string[];
}
export interface DayPlanReply {
  items: Omit<PlanItem, "id">[];
  summary?: string;
}

export class AgentNotConnectedError extends Error {
  constructor() {
    super("COLOURS AI backend is not connected.");
    this.name = "AgentNotConnectedError";
  }
}

const BASE = (
  import.meta.env.VITE_COLOURS_AI_URL?.trim() ||
  (import.meta.env.DEV ? "http://localhost:4000" : "")
).replace(/\/+$/, "");
export const aiConnected = Boolean(BASE) || !import.meta.env.DEV;

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  if (!aiConnected) throw new AgentNotConnectedError();
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error(`The assistant returned an error (${res.status}). Please try again.`);
  return (await res.json()) as T;
}

export const askAgent = (req: AgentRequest, signal?: AbortSignal) => post<AgentReply>(`/agents/${req.agent}`, req, signal);
export interface AgentStreamHandlers {
  onToken: (text: string) => void;
  onDone: (reply: AgentReply) => void;
  onError: (error: Error) => void;
}

export async function streamAgent(
  req: AgentRequest,
  handlers: AgentStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  if (!aiConnected) throw new AgentNotConnectedError();
  const res = await fetch(`${BASE}/agents/${req.agent}/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(req),
    signal,
  });
  if (!res.ok) {
    let message = `The assistant returned an error (${res.status}).`;
    try {
      const body = await res.json() as { error?: string };
      if (body.error) message = body.error;
    } catch {}
    throw new Error(message);
  }
  if (!res.body) throw new Error("Streaming is not supported by this connection.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let done = false;

  const consume = (block: string) => {
    let event = "message";
    let data = "";
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) data += `${line.slice(5).trim()}\n`;
    }
    if (!data.trim()) return;
    let payload: any = null;
    try { payload = JSON.parse(data.trim()); } catch { return; }
    if (event === "token" && typeof payload.text === "string") handlers.onToken(payload.text);
    if (event === "done") {
      done = true;
      handlers.onDone(payload as AgentReply);
    }
    if (event === "error") handlers.onError(new Error(payload.error || "AI generation failed."));
  };

  try {
    while (!done) {
      const { value, done: readerDone } = await reader.read();
      if (readerDone) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      blocks.forEach(consume);
    }
  } finally {
    reader.releaseLock();
  }
  buffer += decoder.decode();
  if (buffer.trim()) consume(buffer);
}
export const requestDayPlan = (req: DayPlanRequest, signal?: AbortSignal) =>
  post<DayPlanReply>("/agents/dayplan/plan", req, signal);

export interface DayPlanStreamHandlers {
  onToken: (text: string) => void;
  onDone: (reply: DayPlanReply) => void;
  onError: (error: Error) => void;
}

export async function streamDayPlan(
  req: DayPlanRequest,
  handlers: DayPlanStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  if (!aiConnected) throw new AgentNotConnectedError();
  const res = await fetch(`${BASE}/agents/dayplan/plan/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(req),
    signal,
  });
  if (!res.ok) {
    let message = `The assistant returned an error (${res.status}).`;
    try {
      const body = await res.json() as { error?: string };
      if (body.error) message = body.error;
    } catch {}
    throw new Error(message);
  }
  if (!res.body) throw new Error("Streaming is not supported by this connection.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let done = false;

  const consume = (block: string) => {
    let event = "message";
    let data = "";
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) data += `${line.slice(5).trim()}\n`;
    }
    if (!data.trim()) return;
    let payload: any = null;
    try { payload = JSON.parse(data.trim()); } catch { return; }
    if (event === "token" && typeof payload.text === "string") handlers.onToken(payload.text);
    if (event === "done") {
      done = true;
      handlers.onDone(payload as DayPlanReply);
    }
    if (event === "error") handlers.onError(new Error(payload.error || "Day Plan generation failed."));
  };

  try {
    while (!done) {
      const { value, done: readerDone } = await reader.read();
      if (readerDone) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      blocks.forEach(consume);
    }
  } finally {
    reader.releaseLock();
  }
  buffer += decoder.decode();
  if (buffer.trim()) consume(buffer);
}

/** Vendor registration integration point (frontend only — no endpoint is assumed). */
export interface VendorApplication {
  ownerName: string;
  mobile: string;
  email: string;
  stallName: string;
  categoryId: string;
  description: string;
  stallNumber?: string;
}
export type VendorSubmitResult = { status: "not-open" } | { status: "submitted"; applicationId?: string };
/** Submits vendor application to backend when connected; otherwise returns not-open. */
export async function submitVendorApplication(application: VendorApplication): Promise<VendorSubmitResult> {
  if (!aiConnected) return { status: "not-open" };
  const res = await post<{ status: "submitted"; application?: { id: string } }>("/api/vendors/apply", application);
  return { status: "submitted", applicationId: res.application?.id };
}

export interface AgentMeta {
  id: AgentId;
  name: string;
  tagline: string;
  blurb: string;
  colour: string; // tailwind bg class
  text: string;
  icon: "chat" | "fork" | "pin" | "calendar";
  starters: string[];
}

export const AGENTS: AgentMeta[] = [
  {
    id: "chat",
    name: "Chat Agent",
    tagline: "Festival Host",
    blurb: "Festival schedule, general help and curated street-food discovery.",
    colour: "bg-[#F5B82E]",
    text: "text-[#241A16]",
    icon: "chat",
    starters: ["What are the festival dates?", "Where can I find momos?", "Which stalls have offers today?"],
  },
  {
    id: "recommend",
    name: "Food Recommendation Agent",
    tagline: "Flavour Picks",
    blurb: "Dish pairings, budget-based discovery, menus and offers.",
    colour: "bg-[#F28C28]",
    text: "text-white",
    icon: "fork",
    starters: ["Best veg dishes under ₹100", "Something sweet after dinner", "Spicy non-veg for two"],
  },
  {
    id: "map",
    name: "Map Agent",
    tagline: "Ground Navigator",
    blurb: "Stall discovery, coordinate highlighting and walking directions.",
    colour: "bg-[#D94332]",
    text: "text-white",
    icon: "pin",
    starters: ["Take me to Chai Adda", "Which stalls are on the west row?", "Show the route to stall 13"],
  },
  {
    id: "dayplan",
    name: "Day Plan Agent",
    tagline: "Night Planner",
    blurb: "Pick a date, set a budget and build a personalised tasting itinerary.",
    colour: "bg-[#9E2424]",
    text: "text-white",
    icon: "calendar",
    starters: ["Plan my Friday evening", "₹500 budget for 3 friends", "Veg-only food crawl"],
  },
];
