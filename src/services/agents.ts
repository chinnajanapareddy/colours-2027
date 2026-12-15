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
  context?: {
    budget?: number | null;
    diet?: "veg" | "nonveg" | "any";
    selectedStallId?: string | null;
    date?: string;
  };
}
export interface AgentReply {
  reply: string;
  /** Stall ids the agent wants highlighted / linked. */
  stallIds?: string[];
  /** Menu item ids the agent recommends. */
  dishIds?: string[];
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

const BASE = (import.meta.env.VITE_COLOURS_AI_URL ?? "").replace(/\/+$/, "");
export const aiConnected = BASE.length > 0;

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
export const requestDayPlan = (req: DayPlanRequest, signal?: AbortSignal) =>
  post<DayPlanReply>("/agents/dayplan/plan", req, signal);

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
