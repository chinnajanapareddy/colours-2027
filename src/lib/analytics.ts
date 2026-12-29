import { API_BASE } from "@/services/api/client";

const VISITOR_KEY = "colours27.visitorId";

export type AnalyticsEventType =
  | "page_view"
  | "click"
  | "popup_impression"
  | "popup_click"
  | "lets_see_click"
  | "story_visit"
  | "registration_click"
  | "registration_success"
  | "story_submission"
  | "diary_feed_visit"
  | "diary_popup_impression"
  | "diary_popup_click"
  | "diary_registration"
  | "diary_submission";

export function getVisitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || id.length < 8) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "anon-session";
  }
}

export function trackAnalyticsEvent(eventType: AnalyticsEventType, pagePath?: string): void {
  try {
    const path = pagePath ?? (typeof window !== "undefined" ? window.location.pathname : "/");
    void fetch(`${API_BASE}/api/analytics/event`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType,
        pagePath: path,
        visitorId: getVisitorId(),
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* never block UI on analytics */
  }
}
