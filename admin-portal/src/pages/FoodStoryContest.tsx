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
  stall_name: string | null;
  food_item: string | null;
  loves: number;
  views: number;
  score: number;
  prize: string;
  published: boolean;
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

/** Formats any ISO timestamp into YYYY-MM-DDTHH:mm in Asia/Kolkata (IST) regardless of browser timezone. */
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

/** Converts an IST YYYY-MM-DDTHH:mm input value into an explicit +05:30 ISO string. */
function fromIstLocalInput(val: string): string {
  if (!val) return val;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val)) {
    return `${val}:00+05:30`;
  }
  return new Date(val).toISOString();
}

export function FoodStoryContest() {
  const [config, setConfig] = useState<ContestConfig | null>(null);
  const [phase, setPhase] = useState<string>("upcoming");
  const [contestDate, setContestDate] = useState("2027-01-07");
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<SubmissionRow[]>([]);
  const [selectedWinnerIds, setSelectedWinnerIds] = useState<string[]>([]);
  const [suspiciousEvents, setSuspiciousEvents] = useState<Array<{ story_id: string; event_type: string; ip_hash: string; created_at: string }>>([]);
  const [winners, setWinners] = useState<WinnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async (dateOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = dateOverride ? `?date=${encodeURIComponent(dateOverride)}` : "";
      const data = await contestFetch<{
        contestDate: string;
        phase: string;
        config: ContestConfig;
        submissions: SubmissionRow[];
        dailyLeaderboard: SubmissionRow[];
        suspiciousEvents: Array<{ story_id: string; event_type: string; ip_hash: string; created_at: string }>;
        winners: WinnerRow[];
      }>(`/api/admin/contest/overview${qs}`);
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
      setSelectedWinnerIds([]);
      setSuspiciousEvents(data.suspiciousEvents);
      setWinners(data.winners);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contest data.");
    } finally {
      setLoading(false);
    }
  }, []);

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
    setError(null);
    setMessage(null);
    try {
      await contestFetch(`/api/admin/contest/stories/${encodeURIComponent(id)}`, { method: "DELETE" });
      setMessage("Submission removed from public feed and leaderboard.");
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove submission.");
    }
  };

  const finalizeDay = async (publish: boolean) => {
    setError(null);
    setMessage(null);
    try {
      await contestFetch("/api/admin/contest/finalize", {
        method: "POST",
        body: JSON.stringify({
          contestDate,
          publish,
          storyIds: selectedWinnerIds.length > 0 ? selectedWinnerIds : undefined,
        }),
      });
      setMessage(
        publish
          ? `Daily winners approved & published for ${contestDate}.`
          : `Draft winners saved for ${contestDate}.`,
      );
      await load(contestDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize winners.");
    }
  };

  const clearWinnersForDate = async (date: string) => {
    setError(null);
    setMessage(null);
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
          <h1 className="text-2xl font-bold tracking-tight">Food Story Contest</h1>
          <p className="text-sm text-muted">
            Configure IST dates, daily windows, scoring weights, prizes, moderate entries, and approve daily winners.
          </p>
        </div>
        <span className="rounded-full bg-soft px-3 py-1 text-xs font-bold uppercase">
          Phase: {phase}
        </span>
      </div>

      {error && <div className="card border-bad/30 bg-red-50 p-4 text-sm font-semibold text-bad">{error}</div>}
      {message && <div className="card border-good/30 bg-emerald-50 p-4 text-sm font-semibold text-good">{message}</div>}

      {loading || !config ? (
        <div className="card p-6 text-sm text-muted">Loading Food Story Contest console...</div>
      ) : (
        <>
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
                Contest Title
                <input
                  className="input mt-1"
                  value={config.title}
                  onChange={(e) => setConfig((c) => (c ? { ...c, title: e.target.value } : c))}
                />
              </label>
              <label className="text-xs font-semibold">
                Official Hashtag
                <input
                  className="input mt-1"
                  value={config.hashtag}
                  onChange={(e) => setConfig((c) => (c ? { ...c, hashtag: e.target.value } : c))}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold">
                  Like Weight
                  <input
                    type="number"
                    className="input mt-1"
                    value={config.likeWeight}
                    onChange={(e) => setConfig((c) => (c ? { ...c, likeWeight: Number(e.target.value) } : c))}
                  />
                </label>
                <label className="text-xs font-semibold">
                  View Weight
                  <input
                    type="number"
                    className="input mt-1"
                    value={config.viewWeight}
                    onChange={(e) => setConfig((c) => (c ? { ...c, viewWeight: Number(e.target.value) } : c))}
                  />
                </label>
              </div>
              <label className="text-xs font-semibold">
                Start Date &amp; Time (IST)
                <input
                  type="datetime-local"
                  className="input mt-1"
                  value={config.startsAt}
                  onChange={(e) => setConfig((c) => (c ? { ...c, startsAt: e.target.value } : c))}
                />
              </label>
              <label className="text-xs font-semibold">
                End Date &amp; Time (IST)
                <input
                  type="datetime-local"
                  className="input mt-1"
                  value={config.endsAt}
                  onChange={(e) => setConfig((c) => (c ? { ...c, endsAt: e.target.value } : c))}
                />
              </label>
              <label className="text-xs font-semibold">
                1st Prize / Gift
                <input
                  className="input mt-1"
                  value={config.prize1}
                  onChange={(e) => setConfig((c) => (c ? { ...c, prize1: e.target.value } : c))}
                />
              </label>
              <label className="text-xs font-semibold">
                2nd Prize / Gift
                <input
                  className="input mt-1"
                  value={config.prize2}
                  onChange={(e) => setConfig((c) => (c ? { ...c, prize2: e.target.value } : c))}
                />
              </label>
              <label className="text-xs font-semibold">
                3rd Prize / Gift
                <input
                  className="input mt-1"
                  value={config.prize3}
                  onChange={(e) => setConfig((c) => (c ? { ...c, prize3: e.target.value } : c))}
                />
              </label>
            </div>

            {/* Daily Contest Windows */}
            <div className="space-y-2 rounded-xl border border-line bg-soft/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-muted">Daily Contest Periods (IST)</span>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((c) =>
                      c
                        ? {
                            ...c,
                            dailyWindows: [
                              ...c.dailyWindows,
                              { day: c.dailyWindows.length + 1, date: "2027-01-07", label: `Day ${c.dailyWindows.length + 1}` },
                            ],
                          }
                        : c,
                    )
                  }
                  className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold border border-line"
                >
                  + Add Day
                </button>
              </div>
              <div className="space-y-2">
                {config.dailyWindows.map((w, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-4">
                    <input
                      type="number"
                      className="input"
                      value={w.day}
                      onChange={(e) =>
                        setConfig((c) =>
                          c
                            ? {
                                ...c,
                                dailyWindows: c.dailyWindows.map((row, i) =>
                                  i === idx ? { ...row, day: Number(e.target.value) } : row,
                                ),
                              }
                            : c,
                        )
                      }
                      placeholder="Day #"
                    />
                    <input
                      type="date"
                      className="input"
                      value={w.date}
                      onChange={(e) =>
                        setConfig((c) =>
                          c
                            ? {
                                ...c,
                                dailyWindows: c.dailyWindows.map((row, i) =>
                                  i === idx ? { ...row, date: e.target.value } : row,
                                ),
                              }
                            : c,
                        )
                      }
                    />
                    <input
                      className="input"
                      value={w.label}
                      onChange={(e) =>
                        setConfig((c) =>
                          c
                            ? {
                                ...c,
                                dailyWindows: c.dailyWindows.map((row, i) =>
                                  i === idx ? { ...row, label: e.target.value } : row,
                                ),
                              }
                            : c,
                        )
                      }
                      placeholder="Label"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((c) =>
                          c ? { ...c, dailyWindows: c.dailyWindows.filter((_, i) => i !== idx) } : c,
                        )
                      }
                      className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold">
              Contest Rules
              <textarea
                rows={2}
                className="input mt-1"
                value={config.rules}
                onChange={(e) => setConfig((c) => (c ? { ...c, rules: e.target.value } : c))}
              />
            </label>
            <button type="submit" className="rounded-xl bg-[var(--primary)] px-5 py-2 text-sm font-bold text-white">
              Save Contest Settings
            </button>
          </form>

          {/* Daily Leaderboard Review & Winner Approval */}
          <div className="card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Daily Leaderboard &amp; Winner Approval</h2>
                <p className="text-xs text-muted">
                  Pick up to 3 entries in rank order (1st, 2nd, 3rd) or leave blank to use the top 3 by valid score.
                </p>
              </div>
              <div className="flex items-center gap-2">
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
            </div>

            {dailyLeaderboard.length === 0 ? (
              <p className="text-xs text-muted">No approved entries found for {contestDate} (IST).</p>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line">
                {dailyLeaderboard.map((entry, idx) => {
                  const pickOrder = selectedWinnerIds.indexOf(entry.id);
                  return (
                    <label key={entry.id} className="flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-soft/40">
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
                        {pickOrder >= 0 && (
                          <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                            Picked #{pickOrder + 1}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold">
                        {entry.score} pts ({entry.loves} ♥ · {entry.views} views)
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void finalizeDay(true)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
              >
                Approve &amp; Publish Daily Winners
              </button>
              <button
                type="button"
                onClick={() => void finalizeDay(false)}
                className="rounded-xl border border-line px-4 py-2 text-xs font-bold"
              >
                Save Draft Only
              </button>
              <button
                type="button"
                onClick={() => void clearWinnersForDate(contestDate)}
                className="rounded-xl border border-rose-300 px-4 py-2 text-xs font-bold text-rose-700"
              >
                Reject / Clear {contestDate} Winners
              </button>
            </div>

            {winners.length > 0 && (
              <div className="divide-y divide-line pt-2">
                {winners.map((w) => (
                  <div key={`${w.contest_date}-${w.rank}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <span>
                      <strong>#{w.rank} {w.author_name}</strong> ({w.contest_date}) · {w.score} pts ({w.loves} ♥, {w.views} views) · {w.prize}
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

          {/* All Submissions & Suspicious Alerts */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="text-base font-bold">All Submissions ({submissions.length})</h2>
              <span className="text-xs font-semibold text-bad">
                Suspicious Alerts: {suspiciousEvents.length}
              </span>
            </div>
            <div className="divide-y divide-line">
              {submissions.map((s, idx) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-7 font-bold">#{idx + 1}</span>
                    {s.image_url && s.media_type === "image" && (
                      <img src={s.image_url} alt={s.text} className="h-12 w-12 rounded-lg object-cover" />
                    )}
                    <div>
                      <div className="font-bold">
                        {s.name} {s.contest_entry && <span className="ml-1 rounded bg-soft px-1.5 py-0.5 text-[10px]">CONTEST</span>}
                        {s.moderation_status === "removed" && <span className="ml-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">REMOVED</span>}
                      </div>
                      <div className="text-xs text-muted">
                        {[s.food_item, s.stall_name].filter(Boolean).join(" @ ") || "Festival Story"} · {s.text}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right text-xs">
                      <div className="font-bold">{s.score} pts</div>
                      <div className="text-muted">{s.loves} ♥ · {s.views} views</div>
                      {s.suspicious_count > 0 && (
                        <div className="font-bold text-bad">{s.suspicious_count} suspicious</div>
                      )}
                    </div>
                    {s.moderation_status !== "removed" && (
                      <button
                        type="button"
                        onClick={() => void removeSubmission(s.id)}
                        className="rounded-xl border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
