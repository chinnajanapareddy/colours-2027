import { useCallback, useEffect, useState } from "react";
import { getAccessToken } from "../lib/session";

interface DailyWindow {
  day: number;
  date: string;
  label: string;
}

interface ContestConfig {
  title: string;
  prize1: string;
  prize2: string;
  prize3: string;
  rules: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
  hashtag: string;
  likeWeight: number;
  viewWeight: number;
  dailyWindows: DailyWindow[];
}

interface SubmissionRow {
  id: string;
  name: string;
  text: string;
  image_url: string | null;
  media_type: string;
  stall_name: string | null;
  food_item: string | null;
  contest_entry: boolean;
  moderation_status: string;
  views: number;
  loves: number;
  score: number;
  suspicious_count: number;
  created_at: string;
}

interface WinnerRow {
  contest_date: string;
  rank: number;
  story_id: string | null;
  author_name: string;
  participant_code?: string | null;
  stall_name: string | null;
  food_item: string | null;
  loves: number;
  views: number;
  score: number;
  prize: string;
  published: boolean;
}

interface ParticipantRow {
  id: string;
  participant_code: string;
  mobile: string;
  status: string;
  created_at: string;
  stories_count: number;
  total_score: number;
}

interface OverallBoardRow {
  participant_code: string;
  stories_count: number;
  total_likes: number;
  total_valid_views: number;
  total_raw_views: number;
  final_score: number;
}

interface AnalyticsOverview {
  range: string;
  reach: {
    totalVisitors: number;
    uniqueVisitors: number;
    returningVisitors: number;
    totalPageViews: number;
    topPages: Array<{ page_path: string; views: number }>;
  };
  engagement: {
    totalClicks: number;
    popupImpressions: number;
    popupClicks: number;
    letsSeeClicks: number;
    storyVisits: number;
    registrationClicks: number;
    successfulRegistrations: number;
    storySubmissions: number;
  };
  contestPerformance: {
    totalParticipants: number;
    dailyActiveParticipants: number;
    totalFoodStories: number;
    totalValidLikes: number;
    totalValidViews: number;
    totalRawViews: number;
  };
  dailyBreakdown: Array<{
    event_date: string;
    unique_visitors: number;
    page_views: number;
    popup_impressions: number;
    registrations: number;
    submissions: number;
  }>;
}

async function contestFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

function toIstLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

function fromIstLocalInput(val: string): string {
  if (!val) return val;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val)) return `${val}:00+05:30`;
  return new Date(val).toISOString();
}

export function FoodStoryContest() {
  const [subTab, setSubTab] = useState<"analytics" | "participants" | "winners" | "settings">("analytics");
  const [analyticsRange, setAnalyticsRange] = useState("summary");
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);

  const [config, setConfig] = useState<ContestConfig | null>(null);
  const [phase, setPhase] = useState<string>("upcoming");
  const [contestDate, setContestDate] = useState("2027-01-07");
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<SubmissionRow[]>([]);
  const [overallLeaderboard, setOverallLeaderboard] = useState<OverallBoardRow[]>([]);
  const [participants, setParticipants] = useState<ParticipantRow[]>([]);
  const [selectedWinnerIds, setSelectedWinnerIds] = useState<string[]>([]);
  const [suspiciousEvents, setSuspiciousEvents] = useState<Array<{ story_id: string; event_type: string; ip_hash: string; created_at: string }>>([]);
  const [winners, setWinners] = useState<WinnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async (dateOverride?: string, rangeOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = dateOverride ? `?date=${encodeURIComponent(dateOverride)}` : "";
      const rQs = `?range=${encodeURIComponent(rangeOverride ?? analyticsRange)}`;
      const [data, aData] = await Promise.all([
        contestFetch<{
          contestDate: string;
          phase: string;
          config: ContestConfig;
          submissions: SubmissionRow[];
          dailyLeaderboard: SubmissionRow[];
          overallLeaderboard: OverallBoardRow[];
          participants: ParticipantRow[];
          suspiciousEvents: Array<{ story_id: string; event_type: string; ip_hash: string; created_at: string }>;
          winners: WinnerRow[];
        }>(`/api/admin/contest/overview${qs}`),
        contestFetch<AnalyticsOverview>(`/api/admin/analytics/overview${rQs}`),
      ]);
      setConfig({
        ...data.config,
        startsAt: toIstLocalInput(data.config.startsAt),
        endsAt: toIstLocalInput(data.config.endsAt),
        dailyWindows: Array.isArray(data.config.dailyWindows) ? data.config.dailyWindows : [],
      });
      setPhase(data.phase);
      setContestDate(data.contestDate);
      setSubmissions(data.submissions);
      setDailyLeaderboard(data.dailyLeaderboard ?? []);
      setOverallLeaderboard(data.overallLeaderboard ?? []);
      setParticipants(data.participants ?? []);
      setSelectedWinnerIds([]);
      setSuspiciousEvents(data.suspiciousEvents);
      setWinners(data.winners);
      setAnalytics(aData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contest data.");
    } finally {
      setLoading(false);
    }
  }, [analyticsRange]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setError(null);
    setMessage(null);
    try {
      await contestFetch("/api/admin/contest/config", {
        method: "PUT",
        body: JSON.stringify({
          ...config,
          startsAt: fromIstLocalInput(config.startsAt),
          endsAt: fromIstLocalInput(config.endsAt),
        }),
      });
      setMessage("Contest configuration saved (IST).");
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save configuration.");
    }
  };

  const removeSubmission = async (id: string) => {
    try {
      await contestFetch(`/api/admin/contest/stories/${encodeURIComponent(id)}`, { method: "DELETE" });
      setMessage("Submission removed.");
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove submission.");
    }
  };

  const finalizeDay = async (publish: boolean) => {
    try {
      await contestFetch("/api/admin/contest/finalize", {
        method: "POST",
        body: JSON.stringify({
          contestDate,
          publish,
          storyIds: selectedWinnerIds.length > 0 ? selectedWinnerIds : undefined,
        }),
      });
      setMessage(publish ? `Approved & published winners for ${contestDate}.` : `Saved draft winners for ${contestDate}.`);
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize winners.");
    }
  };

  const clearWinnersForDate = async (date: string) => {
    try {
      await contestFetch(`/api/admin/contest/winners/${encodeURIComponent(date)}`, { method: "DELETE" });
      setMessage(`Cleared winners for ${date}.`);
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear winners.");
    }
  };

  const togglePublish = async (date: string, published: boolean) => {
    try {
      await contestFetch(`/api/admin/contest/winners/${encodeURIComponent(date)}/publish`, {
        method: "PATCH",
        body: JSON.stringify({ published }),
      });
      setMessage(`Winners for ${date} ${published ? "published" : "unpublished"}.`);
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update publish status.");
    }
  };

  const toggleWinnerPick = (id: string) => {
    setSelectedWinnerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Food Story Contest &amp; Analytics</h1>
          <p className="text-sm text-muted">
            Monitor website reach, popup engagement, participant mobile registry, leaderboards, and daily winners.
          </p>
        </div>
        <span className="rounded-full bg-soft px-3 py-1 text-xs font-bold uppercase">
          Phase: {phase}
        </span>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "analytics", label: "Website & Contest Analytics" },
            { id: "participants", label: `Participants (${participants.length}) & Overall` },
            { id: "winners", label: "Daily Winners & Moderation" },
            { id: "settings", label: "Contest Settings (IST)" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === t.id ? "bg-[var(--primary)] text-white" : "border border-line bg-white text-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="card border-bad/30 bg-red-50 p-4 text-sm font-semibold text-bad">{error}</div>}
      {message && <div className="card border-good/30 bg-emerald-50 p-4 text-sm font-semibold text-good">{message}</div>}

      {loading ? (
        <div className="card p-6 text-sm text-muted">Loading Food Story Contest console...</div>
      ) : (
        <>
          {subTab === "analytics" && analytics && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: "today", label: "Today" },
                  { id: "2027-01-07", label: "January 7" },
                  { id: "2027-01-08", label: "January 8" },
                  { id: "2027-01-09", label: "January 9" },
                  { id: "summary", label: "3-Day Summary" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setAnalyticsRange(f.id);
                      void load(contestDate, f.id);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                      analyticsRange === f.id ? "bg-[var(--primary)] text-white" : "border border-line bg-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Website Reach */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Unique Visitors</div>
                  <div className="mt-1 text-2xl font-extrabold">{analytics.reach.uniqueVisitors}</div>
                </div>
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Returning Visitors</div>
                  <div className="mt-1 text-2xl font-extrabold">{analytics.reach.returningVisitors}</div>
                </div>
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Total Page Views</div>
                  <div className="mt-1 text-2xl font-extrabold">{analytics.reach.totalPageViews}</div>
                </div>
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Total Participants</div>
                  <div className="mt-1 text-2xl font-extrabold">{analytics.contestPerformance.totalParticipants}</div>
                </div>
              </div>

              {/* Popup & Contest Engagement */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Popup Impressions</div>
                  <div className="mt-1 text-xl font-extrabold">{analytics.engagement.popupImpressions}</div>
                </div>
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Popup / Let&apos;s See Clicks</div>
                  <div className="mt-1 text-xl font-extrabold">
                    {analytics.engagement.popupClicks} / {analytics.engagement.letsSeeClicks}
                  </div>
                </div>
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Registrations / Submissions</div>
                  <div className="mt-1 text-xl font-extrabold">
                    {analytics.engagement.successfulRegistrations} / {analytics.contestPerformance.totalFoodStories}
                  </div>
                </div>
                <div className="card p-4">
                  <div className="text-xs font-bold uppercase text-muted">Valid Likes · Valid / Raw Views</div>
                  <div className="mt-1 text-xl font-extrabold">
                    {analytics.contestPerformance.totalValidLikes} · {analytics.contestPerformance.totalValidViews} /{" "}
                    {analytics.contestPerformance.totalRawViews}
                  </div>
                </div>
              </div>

              {/* Daily Comparison Chart + Top Pages */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card p-5 space-y-3">
                  <h2 className="text-base font-bold">Daily Comparison</h2>
                  {analytics.dailyBreakdown.length === 0 ? (
                    <p className="text-xs text-muted">No analytics events recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {analytics.dailyBreakdown.map((d) => {
                        const maxVal = Math.max(1, ...analytics.dailyBreakdown.map((x) => x.page_views));
                        const pct = Math.round((d.page_views / maxVal) * 100);
                        return (
                          <div key={d.event_date} className="space-y-1 text-xs">
                            <div className="flex justify-between font-semibold">
                              <span>{d.event_date}</span>
                              <span>
                                {d.unique_visitors} visitors · {d.page_views} views · {d.registrations} reg · {d.submissions} stories
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-soft">
                              <div className="h-full bg-[var(--primary)]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="card p-5 space-y-3">
                  <h2 className="text-base font-bold">Most Visited Pages</h2>
                  {analytics.reach.topPages.length === 0 ? (
                    <p className="text-xs text-muted">No page views recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-line text-sm">
                      {analytics.reach.topPages.map((p) => (
                        <div key={p.page_path} className="flex justify-between py-2">
                          <span className="font-mono text-xs">{p.page_path}</span>
                          <strong>{p.views}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {subTab === "participants" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="card overflow-hidden">
                <div className="border-b border-line px-5 py-3 text-base font-bold">
                  Registered Participants (Admin Private View)
                </div>
                <div className="divide-y divide-line">
                  {participants.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-5 py-3 text-sm">
                      <div>
                        <div className="font-mono font-bold">{p.participant_code}</div>
                        <div className="text-xs text-muted">{p.mobile} · {p.status}</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-bold">{p.total_score} pts</div>
                        <div className="text-muted">{p.stories_count} stories</div>
                      </div>
                    </div>
                  ))}
                  {participants.length === 0 && <p className="p-5 text-xs text-muted">No contest participants yet.</p>}
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="border-b border-line px-5 py-3 text-base font-bold">
                  Overall 3-Day Leaderboard
                </div>
                <div className="divide-y divide-line">
                  {overallLeaderboard.map((row, idx) => (
                    <div key={row.participant_code} className="flex items-center justify-between px-5 py-3 text-sm">
                      <div>
                        <span className="mr-2 font-bold">#{idx + 1}</span>
                        <span className="font-mono font-bold">{row.participant_code}</span>
                        <div className="text-xs text-muted">{row.stories_count} stories</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-bold">{row.final_score} pts</div>
                        <div className="text-muted">{row.total_likes} ♥ · {row.total_valid_views} valid views</div>
                      </div>
                    </div>
                  ))}
                  {overallLeaderboard.length === 0 && <p className="p-5 text-xs text-muted">No overall rankings yet.</p>}
                </div>
              </div>
            </div>
          )}

          {subTab === "winners" && (
            <div className="space-y-6">
              <div className="card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">Daily Leaderboard &amp; Winner Approval</h2>
                  <input
                    type="date"
                    className="input max-w-xs"
                    value={contestDate}
                    onChange={(e) => {
                      setContestDate(e.target.value);
                      void load(e.target.value);
                    }}
                  />
                </div>
                {dailyLeaderboard.length === 0 ? (
                  <p className="text-xs text-muted">No approved entries found for {contestDate} (IST).</p>
                ) : (
                  <div className="divide-y divide-line rounded-xl border border-line">
                    {dailyLeaderboard.map((entry, idx) => {
                      const pickOrder = selectedWinnerIds.indexOf(entry.id);
                      return (
                        <label key={entry.id} className="flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-sm">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={pickOrder >= 0}
                              onChange={() => toggleWinnerPick(entry.id)}
                            />
                            <span className="font-bold">#{idx + 1}</span>
                            <span>
                              <strong>{entry.name}</strong> · {[entry.food_item, entry.stall_name].filter(Boolean).join(" @ ") || entry.text}
                            </span>
                          </div>
                          <span className="text-xs font-bold">
                            {entry.score} pts ({entry.loves} ♥ · {entry.views} views)
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => void finalizeDay(true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">
                    Approve &amp; Publish Daily Winners
                  </button>
                  <button type="button" onClick={() => void finalizeDay(false)} className="rounded-xl border border-line px-4 py-2 text-xs font-bold">
                    Save Draft Only
                  </button>
                  <button type="button" onClick={() => void clearWinnersForDate(contestDate)} className="rounded-xl border border-rose-300 px-4 py-2 text-xs font-bold text-rose-700">
                    Reject / Clear {contestDate}
                  </button>
                </div>

                {winners.length > 0 && (
                  <div className="divide-y divide-line pt-2">
                    {winners.map((w) => (
                      <div key={`${w.contest_date}-${w.rank}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                        <span>
                          <strong>#{w.rank} {w.participant_code || w.author_name}</strong> ({w.contest_date}) · {w.score} pts · {w.prize}
                        </span>
                        <button
                          type="button"
                          onClick={() => void togglePublish(w.contest_date, !w.published)}
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            w.published ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {w.published ? "Published" : "Unpublished"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-5 py-3">
                  <h2 className="text-base font-bold">Submissions &amp; Moderation ({submissions.length})</h2>
                  <span className="text-xs font-semibold text-bad">Suspicious Alerts: {suspiciousEvents.length}</span>
                </div>
                <div className="divide-y divide-line">
                  {submissions.map((s, idx) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                      <div>
                        <div className="font-bold">#{idx + 1} {s.name}</div>
                        <div className="text-xs text-muted">{[s.food_item, s.stall_name].filter(Boolean).join(" @ ")} · {s.text}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold">{s.score} pts ({s.loves} ♥ · {s.views} views)</span>
                        {s.moderation_status !== "removed" && (
                          <button type="button" onClick={() => void removeSubmission(s.id)} className="rounded-xl border border-rose-300 px-3 py-1 text-xs font-bold text-rose-700">
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {subTab === "settings" && config && (
            <form onSubmit={saveConfig} className="card space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Contest Settings &amp; Scoring Weights (IST)</h2>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={config.active}
                    onChange={(e) => setConfig((c) => (c ? { ...c, active: e.target.checked } : c))}
                  />
                  Contest Enabled
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-semibold">
                  Title
                  <input className="input mt-1" value={config.title} onChange={(e) => setConfig((c) => (c ? { ...c, title: e.target.value } : c))} />
                </label>
                <label className="text-xs font-semibold">
                  Hashtag
                  <input className="input mt-1" value={config.hashtag} onChange={(e) => setConfig((c) => (c ? { ...c, hashtag: e.target.value } : c))} />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold">
                    Like Weight
                    <input type="number" className="input mt-1" value={config.likeWeight} onChange={(e) => setConfig((c) => (c ? { ...c, likeWeight: Number(e.target.value) } : c))} />
                  </label>
                  <label className="text-xs font-semibold">
                    View Weight
                    <input type="number" className="input mt-1" value={config.viewWeight} onChange={(e) => setConfig((c) => (c ? { ...c, viewWeight: Number(e.target.value) } : c))} />
                  </label>
                </div>
                <label className="text-xs font-semibold">
                  Start (IST)
                  <input type="datetime-local" className="input mt-1" value={config.startsAt} onChange={(e) => setConfig((c) => (c ? { ...c, startsAt: e.target.value } : c))} />
                </label>
                <label className="text-xs font-semibold">
                  End (IST)
                  <input type="datetime-local" className="input mt-1" value={config.endsAt} onChange={(e) => setConfig((c) => (c ? { ...c, endsAt: e.target.value } : c))} />
                </label>
                <label className="text-xs font-semibold">
                  1st Prize
                  <input className="input mt-1" value={config.prize1} onChange={(e) => setConfig((c) => (c ? { ...c, prize1: e.target.value } : c))} />
                </label>
                <label className="text-xs font-semibold">
                  2nd Prize
                  <input className="input mt-1" value={config.prize2} onChange={(e) => setConfig((c) => (c ? { ...c, prize2: e.target.value } : c))} />
                </label>
                <label className="text-xs font-semibold">
                  3rd Prize
                  <input className="input mt-1" value={config.prize3} onChange={(e) => setConfig((c) => (c ? { ...c, prize3: e.target.value } : c))} />
                </label>
              </div>
              <textarea rows={2} className="input" value={config.rules} onChange={(e) => setConfig((c) => (c ? { ...c, rules: e.target.value } : c))} />
              <button type="submit" className="rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-bold text-white">
                Save Contest Settings
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
