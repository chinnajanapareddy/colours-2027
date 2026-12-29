import { ApiError, clearSession, getAccessToken, refreshAccessToken, send, type AdminProfile } from "./session";

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  let token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");
  const call = (accessToken: string) =>
    send(path, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  try {
    return (await call(token)) as T;
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    token = await refreshAccessToken();
    if (!token) throw err;
    try {
      return (await call(token)) as T;
    } catch {
      clearSession("Your admin session has expired.");
      throw err;
    }
  }
}

export type CampaignChannel = "whatsapp" | "instagram" | "qr_code" | "college_group" | "direct_referral";
export type CrmStatus =
  | "Potential Lead"
  | "Not Contacted"
  | "Contacted"
  | "Interested"
  | "Negotiating"
  | "Registered"
  | "Rejected";

export interface GrowthOverviewResponse {
  todayIst: string;
  overview: {
    totalUniqueVisitors: number;
    registeredUsers: number;
    dailyActiveUsers: number;
    newRegistrationsToday: number;
    returningVisitors: number;
    totalPageViews: number;
    mapVisits: number;
    diariesParticipants: number;
    diariesSubmissions: number;
    contestParticipants: number;
    contestSubmissions: number;
  };
  growthSeries: Array<{ date: string; uniqueVisitors: number; pageViews: number; registrations: number }>;
  topPages: Array<{ pagePath: string; views: number; uniqueVisitors: number }>;
}

export interface CampaignItem {
  id: string;
  name: string;
  channel: CampaignChannel;
  code: string;
  targetPath: string;
  clicksCount: number;
  registrationsCount: number;
  conversionRate: number;
  status: "active" | "paused" | "archived";
  createdAt: string;
}

export interface AmbassadorItem {
  rank: number;
  id: string;
  fullName: string;
  department: string;
  yearLabel: string;
  mobile: string;
  referralCode: string;
  clicksCount: number;
  verifiedRegistrations: number;
  status: "active" | "inactive";
  createdAt: string;
}

export interface CrmLead {
  id: string;
  stallName: string;
  contactPerson: string;
  mobile: string;
  businessCategory: string;
  contactStatus: CrmStatus;
  interestLevel: "Low" | "Medium" | "High" | "Hot";
  followUpDate: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export const growthApi = {
  me: () => req<{ profile: AdminProfile; user: { otpAuthenticated: boolean } }>("GET", "/api/auth/me"),
  overview: () => req<GrowthOverviewResponse>("GET", "/api/admin/growth/overview"),
  campaigns: () => req<{ campaigns: CampaignItem[] }>("GET", "/api/admin/growth/campaigns"),
  createCampaign: (body: { name: string; channel: CampaignChannel; code?: string; targetPath?: string }) =>
    req("POST", "/api/admin/growth/campaigns", body),
  updateCampaign: (id: string, body: { status?: CampaignItem["status"]; registrationsCount?: number }) =>
    req("PATCH", `/api/admin/growth/campaigns/${encodeURIComponent(id)}`, body),
  deleteCampaign: (id: string) => req("DELETE", `/api/admin/growth/campaigns/${encodeURIComponent(id)}`),
  ambassadors: () => req<{ ambassadors: AmbassadorItem[] }>("GET", "/api/admin/growth/ambassadors"),
  createAmbassador: (body: { fullName: string; department?: string; yearLabel?: string; mobile?: string; referralCode?: string }) =>
    req("POST", "/api/admin/growth/ambassadors", body),
  updateAmbassador: (id: string, body: { verifiedRegistrations?: number; status?: "active" | "inactive" }) =>
    req("PATCH", `/api/admin/growth/ambassadors/${encodeURIComponent(id)}`, body),
  deleteAmbassador: (id: string) => req("DELETE", `/api/admin/growth/ambassadors/${encodeURIComponent(id)}`),
  crm: (status?: string, q?: string) => {
    const qs = new URLSearchParams();
    if (status && status !== "all") qs.set("status", status);
    if (q) qs.set("q", q);
    return req<{ leads: CrmLead[] }>("GET", `/api/admin/growth/crm?${qs.toString()}`);
  },
  createLead: (body: Omit<CrmLead, "id" | "createdAt" | "updatedAt">) =>
    req("POST", "/api/admin/growth/crm", body),
  updateLead: (id: string, body: Partial<Omit<CrmLead, "id" | "createdAt" | "updatedAt">>) =>
    req("PATCH", `/api/admin/growth/crm/${encodeURIComponent(id)}`, body),
  deleteLead: (id: string) => req("DELETE", `/api/admin/growth/crm/${encodeURIComponent(id)}`),
};
