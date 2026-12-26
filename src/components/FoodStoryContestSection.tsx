import { CameraIcon, EyeIcon, HeartIcon, ImageIcon, TrophyIcon, XIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { useApp } from "@/lib/appContext";
import {
  createContestStory,
  getContestFeed,
  getContestLeaderboards,
  getContestToken,
  toggleContestLove,
  uploadContestMediaChunked,
  type ContestFeedStory,
  type ContestLeaderboardsResponse,
} from "@/lib/contest";
import { useFestival } from "@/lib/festival";
import { incrementRemoteView, resolveStoryMediaType, type PhotoContestData } from "@/lib/stories";
import { cn } from "@/utils/cn";
import { ContestAuthAndDashboard } from "./ContestAuthAndDashboard";
import { Sheet } from "./ui";

const FEED_FILTERS = [
  { id: "all", label: "All Stories" },
  { id: "popular", label: "Popular Stories" },
  { id: "most_liked", label: "Most Liked" },
  { id: "most_viewed", label: "Most Viewed" },
  { id: "daily_top", label: "Daily Top Stories" },
] as const;

export function FoodStoryContestSection({
  contestData,
}: {
  contestData: PhotoContestData | null;
}) {
  const { showToast } = useApp();
  const { stalls } = useFestival();
  const [filter, setFilter] = useState<(typeof FEED_FILTERS)[number]["id"]>("all");
  const [boardTab, setBoardTab] = useState<"daily" | "overall">("daily");
  const [selectedDay, setSelectedDay] = useState("2027-01-07");
  const [feed, setFeed] = useState<ContestFeedStory[]>([]);
  const [boards, setBoards] = useState<ContestLeaderboardsResponse | null>(null);
  const [viewerStory, setViewerStory] = useState<ContestFeedStory | null>(null);

  // Submission modal
  const [submitOpen, setSubmitOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [stallId, setStallId] = useState("");
  const [foodItem, setFoodItem] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFeedAndBoards = useCallback(async () => {
    try {
      const [fRes, bRes] = await Promise.all([
        getContestFeed(filter),
        getContestLeaderboards(selectedDay),
      ]);
      setFeed(fRes.stories);
      setBoards(bRes);
    } catch {
      /* ignore transient load errors */
    }
  }, [filter, selectedDay]);

  useEffect(() => {
    void loadFeedAndBoards();
  }, [loadFeedAndBoards]);

  useEffect(() => {
    const onFocus = (e: Event) => {
      const detail = (e as CustomEvent<{ action?: string }>).detail;
      if (detail?.action === "register") {
        document.getElementById("contest-register")?.scrollIntoView({ behavior: "smooth" });
      } else if (detail?.action === "participate" && getContestToken() && contestData?.phase === "live") {
        setSubmitOpen(true);
      }
    };
    window.addEventListener("colours-focus-contest", onFocus);
    return () => window.removeEventListener("colours-focus-contest", onFocus);
  }, [contestData?.phase]);

  const handleOpenViewer = (story: ContestFeedStory) => {
    setViewerStory(story);
    void incrementRemoteView(story.id);
    setFeed((prev) => prev.map((s) => (s.id === story.id ? { ...s, views: s.views + 1 } : s)));
  };

  const handleLike = async (story: ContestFeedStory) => {
    try {
      const res = await toggleContestLove(story.id);
      setFeed((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, loved: res.loved, loves: res.loves } : s)),
      );
      if (viewerStory?.id === story.id) {
        setViewerStory({ ...story, loved: res.loved, loves: res.loves });
      }
      void loadFeedAndBoards();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Register with your mobile number or sign in to like.");
    }
  };

  const onSelectFile = (picked: File | undefined) => {
    if (!picked) return;
    setSubmitError(null);
    const mime = resolveStoryMediaType(picked);
    if (!mime) {
      setSubmitError("Only JPG, PNG, WEBP photos or MP4, WEBM short videos are allowed.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setIsVideo(mime.startsWith("video/"));
    setPreviewUrl(URL.createObjectURL(picked));
  };

  const handleSubmitStory = async () => {
    if (busy || !file) {
      setSubmitError("Select a food photo or short video first.");
      return;
    }
    if (!foodItem.trim() || !caption.trim()) {
      setSubmitError("Enter the food item name and a caption.");
      return;
    }
    setBusy(true);
    setSubmitError(null);
    setUploadPct(0);
    try {
      const uploaded = await uploadContestMediaChunked(file, (pct) => setUploadPct(pct));
      const chosenStall = stalls.find((s) => s.id === stallId);
      const res = await createContestStory({
        text: caption.trim(),
        imageUrl: uploaded.url,
        mediaType: uploaded.mediaType,
        stallId: chosenStall?.id || undefined,
        stallName: chosenStall?.name || undefined,
        foodItem: foodItem.trim(),
        contestTag: contestData?.config.hashtag ?? "#COLOURS27FoodStory",
      });
      trackAnalyticsEvent("story_submission");
      window.dispatchEvent(new CustomEvent("colours-contest-auth-changed"));
      setSubmitOpen(false);
      setCaption("");
      setFoodItem("");
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(null);
      setPreviewUrl(null);
      setUploadPct(null);
      showToast(`Submitted! Daily limit: ${res.usedToday} / 3 USED`);
      await loadFeedAndBoards();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not submit contest story.");
    } finally {
      setBusy(false);
    }
  };

  const isLive = contestData?.phase === "live";

  return (
    <div className="space-y-8">
      {/* 1. Separate Contest Registration & Personal Dashboard */}
      <ContestAuthAndDashboard
        contestLive={isLive}
        onOpenSubmit={() => setSubmitOpen(true)}
        onRegistered={() => void loadFeedAndBoards()}
      />

      {/* 2. Daily & Overall Leaderboards (Participant ID ONLY) */}
      <section className="rounded-2xl border border-[#dcdfe5] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dcdfe5] pb-4">
          <div>
            <h3 className="flex items-center gap-2 text-xl font-black text-[#101114]">
              <TrophyIcon size={22} weight="fill" className="text-[#F28C28]" />
              Live Contest Leaderboards
            </h3>
            <p className="text-xs text-[#5a5e69]">
              Score = (Valid Likes × {boards?.scoring.likeWeight ?? 3}) + (Valid Unique Views ×{" "}
              {boards?.scoring.viewWeight ?? 1}) · Participant IDs only
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBoardTab("daily")}
              className={cn(
                "rounded-xl px-4 py-2 text-xs font-bold",
                boardTab === "daily" ? "bg-[#101114] text-white" : "bg-[#f1f3f6] text-[#5a5e69]",
              )}
            >
              Daily Leaderboard
            </button>
            <button
              type="button"
              onClick={() => setBoardTab("overall")}
              className={cn(
                "rounded-xl px-4 py-2 text-xs font-bold",
                boardTab === "overall" ? "bg-[#101114] text-white" : "bg-[#f1f3f6] text-[#5a5e69]",
              )}
            >
              Overall 3-Day Leaderboard
            </button>
          </div>
        </div>

        {boardTab === "daily" ? (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(boards?.dailyWindows?.length
                ? boards.dailyWindows
                : [
                    { day: 1, date: "2027-01-07", label: "January 7" },
                    { day: 2, date: "2027-01-08", label: "January 8" },
                    { day: 3, date: "2027-01-09", label: "January 9" },
                  ]
              ).map((w) => (
                <button
                  key={w.date}
                  type="button"
                  onClick={() => setSelectedDay(w.date)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-bold",
                    selectedDay === w.date
                      ? "border-[#101114] bg-[#D4FF3E] text-[#101114]"
                      : "border-[#dcdfe5] bg-white text-[#5a5e69]",
                  )}
                >
                  {w.label}
                </button>
              ))}
            </div>

            {!boards?.dailyLeaderboard.length ? (
              <p className="py-6 text-center text-sm text-[#5a5e69]">
                No entries recorded yet for {selectedDay}.
              </p>
            ) : (
              <div className="divide-y divide-[#dcdfe5]">
                {boards.dailyLeaderboard.map((row) => (
                  <div key={row.storyId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-7 text-sm font-black">#{row.rank}</span>
                      {row.src && (
                        row.mediaType === "video" ? (
                          <video src={row.src} muted playsInline className="h-12 w-12 rounded-lg object-cover" />
                        ) : (
                          <img src={row.src} alt={row.foodItem || row.participantCode} className="h-12 w-12 rounded-lg object-cover" />
                        )
                      )}
                      <div>
                        <p className="font-mono text-sm font-black text-[#101114]">{row.participantCode}</p>
                        <p className="text-xs text-[#5a5e69]">
                          {[row.foodItem, row.stallName].filter(Boolean).join(" @ ") || "Food Story"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <p className="text-sm font-black text-[#101114]">{row.score} pts</p>
                      <p className="text-[#5a5e69]">
                        {row.validLikes} ♥ · {row.validViews} valid views
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4">
            {!boards?.overallLeaderboard.length ? (
              <p className="py-6 text-center text-sm text-[#5a5e69]">
                Overall three-day rankings will appear once contest stories are submitted.
              </p>
            ) : (
              <div className="divide-y divide-[#dcdfe5]">
                {boards.overallLeaderboard.map((row) => (
                  <div key={row.participantCode} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-7 text-sm font-black">#{row.rank}</span>
                      <div>
                        <p className="font-mono text-sm font-black text-[#101114]">{row.participantCode}</p>
                        <p className="text-xs text-[#5a5e69]">{row.storiesCount} stories across festival days</p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <p className="text-sm font-black text-[#101114]">{row.finalScore} pts</p>
                      <p className="text-[#5a5e69]">
                        {row.totalValidLikes} ♥ · {row.totalValidViews} valid views
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Live Food Story Feed (Preserved across Jan 7, 8, 9 & after!) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-black text-[#101114]">Live Food Story Feed</h3>
          <div className="flex flex-wrap gap-1.5">
            {FEED_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                  filter === f.id
                    ? "bg-[#101114] text-white"
                    : "border border-[#dcdfe5] bg-white text-[#5a5e69] hover:text-[#101114]",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {feed.length === 0 ? (
          <div className="rounded-2xl border border-[#dcdfe5] bg-white p-8 text-center text-sm text-[#5a5e69]">
            No contest food stories yet. Register with your mobile number to get your Participant ID and join on Jan 7–9!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {feed.map((s) => (
              <article key={s.id} className="flex flex-col overflow-hidden rounded-2xl border border-[#dcdfe5] bg-white shadow-xs">
                <button
                  type="button"
                  onClick={() => handleOpenViewer(s)}
                  className="relative aspect-[4/5] w-full overflow-hidden bg-[#101114] text-left"
                >
                  {s.src && (
                    s.mediaType === "video" ? (
                      <video src={s.src} muted playsInline loop className="h-full w-full object-cover" />
                    ) : (
                      <img src={s.src} alt={s.foodItem || s.text} loading="lazy" className="h-full w-full object-cover" />
                    )
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-[#D4FF3E] px-2.5 py-1 font-mono text-[11px] font-black text-[#101114]">
                    {s.participantCode}
                  </span>
                  <span className="absolute right-3 top-3 rounded-full bg-[#FF3B81] px-2.5 py-1 text-[10px] font-black text-white uppercase">
                    Contest
                  </span>
                </button>
                <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                  <div>
                    <p className="text-sm font-bold text-[#101114]">
                      {[s.foodItem, s.stallName].filter(Boolean).join(" @ ") || "Festival Dish"}
                    </p>
                    <p className="mt-1 text-xs text-[#5a5e69]">{s.text}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#1848C6]">{s.contestTag}</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#dcdfe5] pt-2.5 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleLike(s)}
                        className={cn("inline-flex items-center gap-1 font-bold", s.loved ? "text-[#FF3B81]" : "text-[#5a5e69]")}
                      >
                        <HeartIcon size={15} weight={s.loved ? "fill" : "bold"} />
                        <span>{s.loves}</span>
                      </button>
                      <span className="inline-flex items-center gap-1 text-[#5a5e69]">
                        <EyeIcon size={15} />
                        <span>{s.views}</span>
                      </span>
                    </div>
                    <span className="font-bold text-[#101114]">{s.score} pts</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Fullscreen Viewer */}
      {viewerStory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewerStory(null);
          }}
        >
          <div className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white text-[#101114]">
            <button
              type="button"
              onClick={() => setViewerStory(null)}
              className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-white"
              aria-label="Close viewer"
            >
              <XIcon size={18} weight="bold" />
            </button>
            {viewerStory.src && (
              viewerStory.mediaType === "video" ? (
                <video src={viewerStory.src} controls autoPlay playsInline className="max-h-[65svh] w-full bg-black object-contain" />
              ) : (
                <img src={viewerStory.src} alt={viewerStory.text} className="max-h-[65svh] w-full bg-black object-contain" />
              )
            )}
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#D4FF3E] px-2.5 py-0.5 font-mono text-xs font-black">
                  {viewerStory.participantCode}
                </span>
                <span className="text-xs font-bold">{viewerStory.score} pts</span>
              </div>
              <p className="font-bold">{[viewerStory.foodItem, viewerStory.stallName].filter(Boolean).join(" @ ")}</p>
              <p className="text-sm text-[#5a5e69]">{viewerStory.text}</p>
            </div>
          </div>
        </div>
      )}

      {/* Contest Story Submission Sheet */}
      <Sheet open={submitOpen} onClose={() => setSubmitOpen(false)} label="Submit Food Story Contest Entry">
        <div className="space-y-4 p-5 sm:p-6">
          <h3 className="text-2xl font-black text-[#101114]">Submit Contest Food Story</h3>
          <p className="text-xs text-[#5a5e69]">
            Upload a food photo or short video. Official hashtag{" "}
            <strong className="text-[#1848C6]">{contestData?.config.hashtag ?? "#COLOURS27FoodStory"}</strong> is attached automatically.
          </p>

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => {
              onSelectFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#dcdfe5] bg-[#FFF7ED] py-4 text-sm font-bold"
          >
            <ImageIcon size={18} />
            <CameraIcon size={18} />
            <span>{file ? file.name : "Choose Food Photo or Short Video"}</span>
          </button>

          {previewUrl && (
            isVideo ? (
              <video src={previewUrl} controls muted playsInline className="max-h-48 w-full rounded-xl bg-black object-contain" />
            ) : (
              <img src={previewUrl} alt="Preview" className="max-h-48 w-full rounded-xl object-cover" />
            )
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={stallId}
              onChange={(e) => setStallId(e.target.value)}
              className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm"
            >
              <option value="">Select Food Stall</option>
              {stalls.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.stall_number ? `#${st.stall_number} · ` : ""}{st.name}
                </option>
              ))}
            </select>
            <input
              value={foodItem}
              onChange={(e) => setFoodItem(e.target.value)}
              placeholder="Food item name *"
              className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm"
            />
          </div>

          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write your food story caption *"
            className="w-full rounded-xl border border-[#dcdfe5] p-3 text-sm"
          />

          {busy && uploadPct !== null && (
            <p className="text-xs font-bold text-[#5a5e69]">Uploading media… {uploadPct}%</p>
          )}
          {submitError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {submitError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubmitStory()}
              className="h-11 flex-1 rounded-xl bg-[#101114] text-sm font-black text-[#D4FF3E] disabled:opacity-50"
            >
              {busy ? "Submitting..." : "Submit Contest Story"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setSubmitOpen(false)}
              className="h-11 rounded-xl border border-[#dcdfe5] px-4 text-sm font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
