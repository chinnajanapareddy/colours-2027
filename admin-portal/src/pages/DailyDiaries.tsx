import { DownloadSimpleIcon, EyeIcon, HeartIcon, SparkleIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Chips, Empty, Field, PageTitle } from "../components/ui";
import { getAccessToken, send } from "../lib/session";
import { useStore } from "../lib/store";

interface AdminDiarySubmission {
  id: string;
  participantId: string;
  participantCode: string;
  participantMobile: string;
  categoryId: string;
  categoryName: string;
  caption: string;
  hashtags: string[];
  mediaUrl: string;
  mediaType: "image" | "video";
  submissionDateIst: string;
  moderationStatus: "approved" | "hidden" | "removed";
  featuredStatus: boolean;
  likesCount: number;
  viewsCount: number;
  rawViewsCount: number;
  createdAt: string;
}

interface AdminDiaryCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  color_hex: string;
  active: boolean;
}

interface AdminDiaryResponse {
  todayIst: string;
  submissions: AdminDiarySubmission[];
  categories: AdminDiaryCategory[];
  analytics: {
    totalParticipants: number;
    dailyRegistrations: number;
    dailySubmissions: number;
    totalSubmissions: number;
    totalPhotos: number;
    totalVideos: number;
    totalLikes: number;
    totalViews: number;
    featuredCount: number;
    categoryDistribution: Array<{ category_id: string; category_name: string; count: number }>;
  };
}

async function adminDiaryReq<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");
  return send(path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as Promise<T>;
}

export function DailyDiaries() {
  const { run } = useStore();
  const [data, setData] = useState<AdminDiaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "hidden" | "removed">("all");
  const [busyId, setBusyId] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#1848c6");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (dateFilter) qs.set("date", dateFilter);
      if (categoryFilter !== "all") qs.set("category", categoryFilter);
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (search.trim()) qs.set("q", search.trim());
      const res = await adminDiaryReq<AdminDiaryResponse>("GET", `/api/admin/diaries?${qs.toString()}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, dateFilter, search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const setModeration = async (id: string, moderationStatus: "approved" | "hidden" | "removed") => {
    setBusyId(id);
    await run(async () => {
      await adminDiaryReq("PATCH", `/api/admin/diaries/${encodeURIComponent(id)}/moderation`, { moderationStatus });
      await load();
    }, `Diary post marked ${moderationStatus}.`);
    setBusyId("");
  };

  const toggleFeatured = async (id: string, featuredStatus: boolean) => {
    setBusyId(id);
    await run(async () => {
      await adminDiaryReq("PATCH", `/api/admin/diaries/${encodeURIComponent(id)}/featured`, { featuredStatus });
      await load();
    }, featuredStatus ? "Diary post featured." : "Removed from featured.");
    setBusyId("");
  };

  const handleExportCsv = async () => {
    const token = getAccessToken();
    if (!token) return;
    const res = await fetch("/api/admin/diaries/export.csv", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `colours27-daily-diaries-${data?.todayIst || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await run(async () => {
      await adminDiaryReq("POST", "/api/admin/diaries/categories", {
        name: newCatName.trim(),
        colorHex: newCatColor,
      });
      setNewCatName("");
      await load();
    }, "Category added.");
  };

  const a = data?.analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle
          title="Daily Diaries"
          sub="Community storytelling moderation, featured moments, category management & CSV export."
        />
        <Button variant="primary" onClick={() => void handleExportCsv()}>
          <DownloadSimpleIcon size={16} weight="bold" /> Export CSV
        </Button>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">Total Participants</p>
          <p className="mt-1 text-3xl font-bold">{a?.totalParticipants ?? 0}</p>
          <p className="text-xs text-muted">+{a?.dailyRegistrations ?? 0} today</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">Submissions</p>
          <p className="mt-1 text-3xl font-bold">{a?.totalSubmissions ?? 0}</p>
          <p className="text-xs text-muted">{a?.dailySubmissions ?? 0} today ({data?.todayIst ?? "IST"})</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">Photos / Videos</p>
          <p className="mt-1 text-3xl font-bold">
            {a?.totalPhotos ?? 0} / {a?.totalVideos ?? 0}
          </p>
          <p className="text-xs text-muted">{a?.featuredCount ?? 0} featured</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold text-muted">Engagement</p>
          <p className="mt-1 text-3xl font-bold">{a?.totalLikes ?? 0} ♥</p>
          <p className="text-xs text-muted">{a?.totalViews ?? 0} unique views</p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          className="input"
          type="search"
          placeholder="Search Participant ID (CD27-P...) or mobile"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <input
          className="input"
          type="date"
          aria-label="Filter by IST date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />
        <select
          className="input"
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All categories</option>
          {(data?.categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <Chips
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          ["all", "All"],
          ["approved", "Approved"],
          ["hidden", "Hidden"],
          ["removed", "Removed"],
        ]}
      />

      {/* Submissions List */}
      {loading && !data ? (
        <div className="card p-6 text-sm text-muted">Loading Daily Diaries…</div>
      ) : !data?.submissions.length ? (
        <Empty title="No Daily Diary posts found" body="Submissions matching your filters will appear here." />
      ) : (
        <ul className="card rows">
          {data.submissions.map((s) => (
            <li key={s.id} className="row flex-wrap items-center gap-4">
              {s.mediaType === "video" ? (
                <video src={s.mediaUrl} muted playsInline className="size-16 shrink-0 rounded-xl object-cover bg-soft" />
              ) : (
                <img src={s.mediaUrl} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover bg-soft" />
              )}
              <div className="min-w-0 flex-1 basis-56">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold">{s.participantCode}</span>
                  <span className="text-xs text-muted">{s.participantMobile}</span>
                  <span className={`status ${s.moderationStatus === "approved" ? "is-live" : s.moderationStatus === "hidden" ? "is-pending" : "is-rejected"}`}>
                    {s.moderationStatus}
                  </span>
                  {s.featuredStatus && <span className="status is-live">Featured</span>}
                </div>
                <p className="mt-0.5 text-sm">{s.caption}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span>{s.categoryName}</span>
                  <span>{s.submissionDateIst}</span>
                  <span className="inline-flex items-center gap-1"><HeartIcon size={12} /> {s.likesCount}</span>
                  <span className="inline-flex items-center gap-1"><EyeIcon size={12} /> {s.viewsCount}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  disabled={busyId === s.id}
                  onClick={() => void toggleFeatured(s.id, !s.featuredStatus)}
                >
                  <SparkleIcon size={14} weight={s.featuredStatus ? "fill" : "regular"} />
                  {s.featuredStatus ? "Unfeature" : "Feature"}
                </Button>
                {s.moderationStatus !== "approved" && (
                  <Button disabled={busyId === s.id} onClick={() => void setModeration(s.id, "approved")}>
                    Approve
                  </Button>
                )}
                {s.moderationStatus !== "hidden" && (
                  <Button disabled={busyId === s.id} onClick={() => void setModeration(s.id, "hidden")}>
                    Hide
                  </Button>
                )}
                {s.moderationStatus !== "removed" && (
                  <Button disabled={busyId === s.id} onClick={() => void setModeration(s.id, "removed")}>
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Category Distribution & Management */}
      <section className="card space-y-4 p-5">
        <h2 className="text-lg font-bold">Categories &amp; Distribution</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(a?.categoryDistribution ?? []).map((c) => (
            <div key={c.category_id} className="rounded-xl border border-line bg-soft/40 p-3 text-sm">
              <p className="font-semibold">{c.category_name}</p>
              <p className="text-xs text-muted">{c.count} submissions</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddCategory} className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <Field label="New category name">
            <input
              className="input"
              required
              minLength={2}
              maxLength={60}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Campus Flashmob"
            />
          </Field>
          <Field label="Color">
            <input
              type="color"
              className="h-11 w-16 cursor-pointer rounded-xl border border-line bg-white p-1"
              value={newCatColor}
              onChange={(e) => setNewCatColor(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="primary">Add Category</Button>
        </form>
      </section>
    </div>
  );
}
