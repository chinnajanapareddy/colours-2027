import { API_BASE, apiRequest, getStoredSession } from "./client";

export type AgentId = "chat" | "recommend" | "map" | "dayplan";

export interface AgentCard {
  id: string;
  kind?: "stall" | "dish" | "offer" | "event";
  title: string;
  subtitle?: string;
  price?: number;
  stallId?: string;
  eventId?: string;
  locationId?: string;
}

export interface AgentAction {
  label: string;
  type?: "map" | "stall" | "event" | "plan";
  target?: string;
  locationId?: string;
  stallId?: string;
}

export interface AgentReply {
  reply: string;
  type: string;
  cards: AgentCard[];
  actions: AgentAction[];
  stallIds?: string[];
  dishIds?: string[];
  conversationId?: string;
  meta?: {
    providerId?: string;
    model?: string;
    latencyMs?: number;
  };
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

export interface DayPlanItem {
  time: string;
  activity: string;
  stallId?: string;
  dishName?: string;
  eventId?: string;
  venue?: string;
  costPerPerson?: number;
  durationMin?: number;
}

export interface DayPlanReply {
  items: DayPlanItem[];
  summary: string;
  meta?: {
    providerId?: string;
    model?: string;
    latencyMs?: number;
  };
}

export async function getProvidersHealth(): Promise<{
  ok: boolean;
  ai: { totalCatalogProviders: number; configuredProviders: number; availableProviders: number; connected: boolean };
}> {
  return apiRequest("/health", { auth: false });
}

export async function askAgent(
  agent: AgentId,
  body: {
    message: string;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
    conversationId?: string;
    context?: {
      budget?: number | null;
      diet?: "veg" | "nonveg" | "any";
      selectedStallId?: string | null;
      date?: string;
      previousResultIds?: string[];
    };
  },
): Promise<AgentReply> {
  return apiRequest<AgentReply>(`/agents/${agent}`, {
    method: "POST",
    body: JSON.stringify({ agent, history: [], ...body }),
  });
}

export async function streamAgent(
  agent: AgentId,
  body: Parameters<typeof askAgent>[1],
  onToken: (text: string) => void,
  signal?: AbortSignal,
): Promise<AgentReply> {
  const session = getStoredSession();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;

  const res = await fetch(`${API_BASE}/agents/${agent}/stream`, {
    method: "POST",
    headers,
    body: JSON.stringify({ agent, history: [], ...body }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`AI stream failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let donePayload: AgentReply | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const lines = block.split(/\r?\n/);
      const eventLine = lines.find((l) => l.startsWith("event:"))?.slice(6).trim();
      const dataLine = lines.find((l) => l.startsWith("data:"))?.slice(5).trim();
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventLine === "token" && typeof parsed.text === "string") onToken(parsed.text);
      if (eventLine === "done") donePayload = parsed as AgentReply;
      if (eventLine === "error") throw new Error(parsed.error || "AI generation failed.");
    }
  }

  if (!donePayload) throw new Error("Stream ended before completion.");
  return donePayload;
}

export async function generateDayPlan(body: DayPlanRequest): Promise<DayPlanReply> {
  return apiRequest<DayPlanReply>("/agents/dayplan/plan", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function listConversations(): Promise<{
  conversations: Array<{ id: string; agent_id: string; title: string; created_at: string; updated_at: string }>;
}> {
  return apiRequest("/api/ai/conversations");
}
