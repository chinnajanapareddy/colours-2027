import {
  CalendarBlankIcon,
  CameraIcon,
  CheckCircleIcon,
  EyeIcon,
  HeartIcon,
  MagnifyingGlassIcon,
  ShareNetworkIcon,
  SignOutIcon,
  SparkleIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { useApp } from "@/lib/appContext";
import {
  createDiarySubmission,
  getDiaryCategories,
  getDiaryFeatured,
  getDiaryFeed,
  getDiaryMe,
  getDiaryToday,
  getDiaryToken,
  recordDiaryView,
  registerDiaryParticipant,
  resolveDiaryMediaType,
  setDiarySession,
  toggleDiaryLike,
  uploadDiaryMedia,
  type DiaryCategory,
  type DiaryFeaturedResponse,
  type DiaryMeResponse,
  type DiarySubmission,
  type DiaryTodayResponse,
} from "@/lib/diaries";
import { cn } from "@/utils/cn";

export default function DiariesPage() {
  const { showToast } = useApp();
  const [me, setMe] = useState<DiaryMeResponse | null>(null);
  const [mobile, setMobile] = useState("");
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regNotice, setRegNotice] = useState<string | null>(null);

  const [categories, setCategories] = useState<DiaryCategory[]>([]);
  const [todayData, setTodayData] = useState<DiaryTodayResponse | null>(null);
  const [featuredData, setFeaturedData] = useState<DiaryFeaturedResponse | null>(null);

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedDate, setSelectedDate] = useState("");
  const [searchCode, setSearchCode] = useState("");
  const [sort, setSort] = useState<"latest" | "most_liked" | "most_viewed">("latest");
  const [feed, setFeed] = useState<DiarySubmission[]>([]);
  const [feedPage, setFeedPage] = useState(1);
  const [feedHasMore, setFeedHasMore] = useState(false);
  const [feedLoading, setFeedLoading] = useState(false);

  const [viewer, setViewer] = useState<DiarySubmission | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  // Upload form
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [categoryId, setCategoryId] = useState("my-colours-story");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("#COLOURS27");
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadMe = useCallback(async () => {
    if (!getDiaryToken()) {
      setMe(null);
      return;
    }
    try {
      const data = await getDiaryMe();
      setMe(data);
    } catch {
      setDiarySession(null);
      setMe(null);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const [cRes, tRes, fRes] = await Promise.all([
        getDiaryCategories(),
        getDiaryToday(),
        getDiaryFeatured(),
      ]);
      setCategories(cRes.categories);
      setTodayData(tRes);
      setFeaturedData(fRes);
    } catch {
      /* ignore transient */
    }
  }, []);

  const loadFeed = useCallback(
    async (pageNum = 1, append = false) => {
      setFeedLoading(true);
      try {
        const res = await getDiaryFeed({
          category: selectedCategory,
          date: selectedDate || undefined,
          q: searchCode.trim() || undefined,
          sort,
          page: pageNum,
          limit: 12,
        });
        setFeed((prev) => (append ? [...prev, ...res.submissions] : res.submissions));
        setFeedPage(res.page);
        setFeedHasMore(res.hasMore);
      } catch {
        /* ignore */
      } finally {
        setFeedLoading(false);
      }
    },
    [selectedCategory, selectedDate, searchCode, sort],
  );

  useEffect(() => {
    void loadMe();
    void loadOverview();
    const onAuth = () => void loadMe();
    window.addEventListener("colours-diary-auth-changed", onAuth);
    return () => window.removeEventListener("colours-diary-auth-changed", onAuth);
  }, [loadMe, loadOverview]);

  useEffect(() => {
    void loadFeed(1, false);
  }, [loadFeed]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegBusy(true);
    setRegError(null);
    try {
      const res = await registerDiaryParticipant(mobile);
      trackAnalyticsEvent("diary_registration", "/diaries");
      setRegNotice(res.unverifiedNotice);
      showToast(
        res.returning
          ? `Welcome back! Participant ID: ${res.participant.participantCode}`
          : `Registered! Your Participant ID is ${res.participant.participantCode}`,
      );
      setMobile("");
      await Promise.all([loadMe(), loadOverview()]);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Could not register mobile number.");
    } finally {
      setRegBusy(false);
    }
  };

  const handleSelectFile = (picked: File | undefined) => {
    if (!picked) return;
    setUploadError(null);
    const mime = resolveDiaryMediaType(picked);
    if (!mime) {
      setUploadError("Only JPG, PNG, WebP photos or MP4 short videos are supported.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setIsVideo(mime === "video/mp4");
    setPreviewUrl(URL.createObjectURL(picked));
  };

  const handlePublish = async () => {
    if (uploadBusy || !file) {
      setUploadError("Choose a photo or MP4 video first.");
      return;
    }
    if (caption.trim().length < 2) {
      setUploadError("Write a short caption about your COLOURS moment.");
      return;
    }
    setUploadBusy(true);
    setUploadError(null);
    setUploadPct(0);
    try {
      const uploaded = await uploadDiaryMedia(file, (pct) => setUploadPct(pct));
      await createDiarySubmission({
        categoryId,
        caption: caption.trim(),
        hashtags,
        mediaUrl: uploaded.url,
        mediaType: uploaded.mediaType,
      });
      trackAnalyticsEvent("diary_submission", "/diaries");
      showToast("Your Daily Diary is live! Allowance: 1 / 1 USED today.");
      setUploadOpen(false);
      setCaption("");
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(null);
      setPreviewUrl(null);
      setUploadPct(null);
      await Promise.all([loadMe(), loadOverview(), loadFeed(1, false)]);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not publish your Daily Diary.");
    } finally {
      setUploadBusy(false);
    }
  };

  const openViewer = (item: DiarySubmission) => {
    setViewer(item);
    void recordDiaryView(item.id).then((res) => {
      setFeed((prev) => prev.map((x) => (x.id === item.id ? { ...x, viewsCount: res.viewsCount } : x)));
      setTodayData((prev) =>
        prev
          ? {
              ...prev,
              submissions: prev.submissions.map((x) => (x.id === item.id ? { ...x, viewsCount: res.viewsCount } : x)),
            }
          : prev,
      );
    });
  };

  const handleLike = async (item: DiarySubmission) => {
    try {
      const res = await toggleDiaryLike(item.id);
      const patch = (x: DiarySubmission) =>
        x.id === item.id ? { ...x, liked: res.liked, likesCount: res.likesCount } : x;
      setFeed((prev) => prev.map(patch));
      setTodayData((prev) => (prev ? { ...prev, submissions: prev.submissions.map(patch) } : prev));
      if (viewer?.id === item.id) {
        setViewer({ ...item, liked: res.liked, likesCount: res.likesCount });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update like.");
    }
  };

  const handleShare = async (item: DiarySubmission) => {
    const shareUrl = `${window.location.origin}/diaries?q=${encodeURIComponent(item.participantCode)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `COLOURS ’27 Daily Diary · ${item.participantCode}`,
          text: item.caption,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showToast("Diary link copied to clipboard!");
      }
    } catch {
      /* ignore cancel */
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 md:px-8 md:py-12">
      {/* 1. DAILY DIARIES HERO */}
      <section className="overflow-hidden rounded-[8px] border border-line bg-white">
        <div className="grid h-2 w-full grid-cols-7" aria-hidden="true">
          <span className="bg-dance" />
          <span className="bg-food" />
          <span className="bg-art" />
          <span className="bg-music" />
          <span className="bg-sport" />
          <span className="bg-stage" />
          <span className="bg-fiesta" />
        </div>
        <div className="grid gap-6 p-6 md:grid-cols-[1.35fr_1fr] md:items-center md:p-8">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-art uppercase">
              COLOURS ’27 · Open Community Storytelling
            </p>
            <h1 className="mt-2 text-4xl font-black leading-[0.95] tracking-[-0.03em] text-ink sm:text-5xl">
              COLOURS DAILY DIARIES
            </h1>
            <p className="mt-3 text-lg font-medium text-mute">
              &ldquo;Your Day. Your Moments. Your COLOURS Story.&rdquo;
            </p>
            <p className="mt-2 max-w-xl text-sm text-mute">
              Open to all students, visitors, stall owners, faculty &amp; organizers. Share 1 authentic photo or short MP4 video every day — resets at 12:00 AM IST.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {me ? (
                <button
                  type="button"
                  disabled={me.remainingToday === 0}
                  onClick={() => setUploadOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-soot disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <UploadSimpleIcon size={16} weight="bold" />
                  <span>
                    {me.remainingToday > 0
                      ? "Upload Today's Diary (0 / 1 USED)"
                      : "Today's Limit Used (1 / 1)"}
                  </span>
                </button>
              ) : (
                <a
                  href="#diaries-register"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-soot"
                >
                  <UserPlusIcon size={16} weight="bold" />
                  <span>Register &amp; Get Participant ID</span>
                </a>
              )}
              <a
                href="#diaries-feed"
                className="inline-flex h-11 items-center rounded-full border border-ink px-5 text-xs font-extrabold tracking-wider text-ink uppercase hover:bg-mist"
              >
                Explore Community Feed
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[6px] border border-line bg-mist/60 p-4">
              <p className="text-[10px] font-bold tracking-wider text-mute uppercase">Participants</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-ink">
                {(todayData?.stats.totalParticipants ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-mute">Community IDs</p>
            </div>
            <div className="rounded-[6px] border border-line bg-mist/60 p-4">
              <p className="text-[10px] font-bold tracking-wider text-mute uppercase">Today&rsquo;s Posts</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-ink">
                {(todayData?.stats.todaySubmissions ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-mute">{todayData?.todayIst ?? "Today (IST)"}</p>
            </div>
            <div className="rounded-[6px] border border-line bg-mist/60 p-4">
              <p className="text-[10px] font-bold tracking-wider text-mute uppercase">Total Memories</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-ink">
                {(todayData?.stats.totalSubmissions ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-mute">All festival days</p>
            </div>
            <div className="rounded-[6px] border border-line bg-mist/60 p-4">
              <p className="text-[10px] font-bold tracking-wider text-mute uppercase">Community Likes</p>
              <p className="mt-1 text-2xl font-black tabular-nums text-ink">
                {(todayData?.stats.totalLikes ?? 0).toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-mute">{(todayData?.stats.totalViews ?? 0).toLocaleString("en-IN")} unique views</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. REGISTRATION & PERSONAL DAILY ALLOWANCE */}
      <section id="diaries-register" className="rounded-[8px] border border-line bg-white p-6">
        {!me ? (
          <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:items-center">
            <div>
              <p className="text-xs font-bold tracking-widest text-dance uppercase">
                No OTP · Free &amp; Open to Everyone
              </p>
              <h2 className="mt-1 text-2xl font-black text-ink">
                JOIN COLOURS DAILY DIARIES
              </h2>
              <p className="mt-1.5 text-sm text-mute">
                Enter your mobile number to get your permanent Participant ID (like <code className="font-mono font-bold text-ink">CD27-P84721</code>). Your mobile number is never shown publicly.
              </p>
              <p className="mt-2 text-xs text-mute">
                Note: Mobile numbers are not OTP-verified. Returning participants receive their same Participant ID.
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-3">
              <div className="flex overflow-hidden rounded-[4px] border border-line bg-mist/40 focus-within:border-ink">
                <span className="flex items-center border-r border-line bg-mist px-3.5 text-sm font-bold text-ink">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Enter Your Mobile Number"
                  className="h-12 flex-1 bg-transparent px-3.5 text-sm font-medium text-ink outline-none"
                />
              </div>
              {regError && <p className="text-xs font-semibold text-music">{regError}</p>}
              <button
                type="submit"
                disabled={regBusy}
                className="h-12 w-full rounded-full bg-ink px-6 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-soot disabled:opacity-60"
              >
                {regBusy ? "Registering…" : "Get My Daily Diaries ID →"}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-[4px] bg-ink px-3 py-1 font-mono text-sm font-black text-white">
                  {me.participant.participantCode}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-sport/10 px-3 py-1 text-xs font-bold text-sport">
                  <CheckCircleIcon size={14} weight="fill" /> Active Daily Diaries Member
                </span>
              </div>
              <p className="text-xs text-mute">
                Daily Allowance ({me.todayIst}):{" "}
                <strong className="text-ink">{me.usedToday} / 1 USED</strong> · Resets at {me.resetsAt}
                {regNotice ? ` · ${regNotice}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={me.remainingToday === 0}
                onClick={() => setUploadOpen(true)}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-soot disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CameraIcon size={16} weight="bold" />
                <span>{me.remainingToday > 0 ? "Post Today's Story" : "Posted Today (1 / 1)"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiarySession(null);
                  setMe(null);
                  showToast("Signed out of Daily Diaries.");
                }}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line px-4 text-xs font-semibold text-mute hover:border-ink hover:text-ink"
              >
                <SignOutIcon size={15} /> Switch ID
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. FEATURED MOMENTS & DAILY RECOGNITION */}
      {((featuredData?.featured.length ?? 0) > 0 || (todayData?.recognitionTop.length ?? 0) > 0) && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-widest text-food uppercase">
                Community Recognition (Not a Paid Contest)
              </p>
              <h2 className="mt-1 text-2xl font-black text-ink sm:text-3xl">
                Featured Moments &amp; Today&rsquo;s Highlights
              </h2>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            {/* Admin-Featured Stories */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-sm font-bold tracking-wider text-ink uppercase">
                <SparkleIcon size={16} weight="fill" className="text-food" />
                Admin Featured Stories
              </h3>
              {featuredData?.featured.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {featuredData.featured.slice(0, 4).map((item) => (
                    <DiaryCard key={item.id} item={item} onOpen={openViewer} onLike={handleLike} onShare={handleShare} />
                  ))}
                </div>
              ) : (
                <div className="rounded-[6px] border border-line bg-white p-6 text-sm text-mute">
                  Admin-featured Daily Diary moments will appear here.
                </div>
              )}
            </div>

            {/* Today's Most-Liked Recognition */}
            <div className="rounded-[8px] border border-line bg-white p-5">
              <h3 className="text-sm font-bold tracking-wider text-ink uppercase">
                Today&rsquo;s Most-Liked Moments
              </h3>
              <p className="mt-0.5 text-xs text-mute">Recognized for inspiring festival memories today.</p>
              {todayData?.recognitionTop.length ? (
                <ul className="mt-4 divide-y divide-line">
                  {todayData.recognitionTop.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-6 text-sm font-black text-ink">#{r.rank}</span>
                        {r.mediaType === "video" ? (
                          <video src={r.mediaUrl} muted playsInline className="size-11 shrink-0 rounded-[4px] object-cover" />
                        ) : (
                          <img src={r.mediaUrl} alt={r.caption} className="size-11 shrink-0 rounded-[4px] object-cover" />
                        )}
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-black text-ink">{r.participantCode}</p>
                          <p className="truncate text-xs text-mute">{r.caption}</p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-xs">
                        <p className="font-bold text-dance">{r.likesCount} ♥</p>
                        <p className="text-mute">{r.viewsCount} views</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-mute">No posts today yet. Be the first to share today&rsquo;s moment!</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 4. CATEGORY EXPLORER + 5. PUBLIC FEED + 6. PREVIOUS DAYS */}
      <section id="diaries-feed" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-art uppercase">
              Category Explorer &amp; Archive
            </p>
            <h2 className="mt-1 text-2xl font-black text-ink sm:text-3xl">
              Community Daily Feed
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["latest", "most_liked", "most_viewed"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSort(s)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                  sort === s ? "bg-ink text-white" : "border border-line bg-white text-mute hover:text-ink",
                )}
              >
                {s === "latest" ? "Latest" : s === "most_liked" ? "Most Liked" : "Most Viewed"}
              </button>
            ))}
          </div>
        </div>

        {/* Category Explorer Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-bold transition",
              selectedCategory === "all"
                ? "bg-ink text-white"
                : "border border-line bg-white text-ink hover:bg-mist",
            )}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                selectedCategory === cat.id
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-white text-ink hover:bg-mist",
              )}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: cat.colorHex }} aria-hidden="true" />
              <span>{cat.name}</span>
              <span className="opacity-70">({cat.postCount})</span>
            </button>
          ))}
        </div>

        {/* Search by Participant ID + Date Filter (Previous Days) */}
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="flex items-center gap-2 rounded-[4px] border border-line bg-white px-3">
            <MagnifyingGlassIcon size={16} className="text-mute" />
            <input
              type="search"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value)}
              placeholder="Search by Participant ID (e.g. CD27-P84721) or caption…"
              className="h-11 w-full bg-transparent text-sm text-ink outline-none"
            />
          </div>
          <select
            aria-label="Filter by date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-11 rounded-[4px] border border-line bg-white px-3.5 text-sm font-semibold text-ink"
          >
            <option value="">All Days</option>
            {todayData?.todayIst && <option value={todayData.todayIst}>Today ({todayData.todayIst})</option>}
            {(featuredData?.availableDates ?? [])
              .filter((d) => d.date !== todayData?.todayIst)
              .map((d) => (
                <option key={d.date} value={d.date}>
                  {d.date} ({d.count} posts)
                </option>
              ))}
          </select>
        </div>

        {/* Feed Grid */}
        {feedLoading && feed.length === 0 ? (
          <div className="rounded-[6px] border border-line bg-white p-10 text-center text-sm text-mute">
            Loading Daily Diaries…
          </div>
        ) : feed.length === 0 ? (
          <div className="rounded-[6px] border border-line bg-white p-10 text-center text-sm text-mute">
            No Daily Diary posts match this filter yet. Register above and share today&rsquo;s first memory!
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {feed.map((item) => (
                <DiaryCard key={item.id} item={item} onOpen={openViewer} onLike={handleLike} onShare={handleShare} />
              ))}
            </div>
            {feedHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={feedLoading}
                  onClick={() => void loadFeed(feedPage + 1, true)}
                  className="h-11 rounded-full border border-ink px-6 text-xs font-extrabold tracking-wider text-ink uppercase hover:bg-mist disabled:opacity-50"
                >
                  {feedLoading ? "Loading…" : "Load More Stories"}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 7. COMMUNITY PARTICIPATION CTA */}
      <section className="rounded-[8px] border border-line bg-mist/60 p-6 text-center sm:p-8">
        <p className="text-xs font-bold tracking-widest text-art uppercase">
          Dec 29, 2026 &ndash; Jan 9, 2027
        </p>
        <h2 className="mt-2 text-2xl font-black text-ink sm:text-3xl">
          Every voice makes COLOURS ’27 unforgettable
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-mute">
          One post per person every IST day. Share your preparations, performances, food breaks, and friendships.
        </p>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (me) {
                if (me.remainingToday > 0) setUploadOpen(true);
                else showToast("You already shared today's diary! Resets at 12:00 AM IST.");
              } else {
                document.getElementById("diaries-register")?.scrollIntoView({ behavior: "smooth" });
              }
            }}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-7 text-xs font-extrabold tracking-wider text-white uppercase hover:bg-soot"
          >
            <CameraIcon size={17} weight="bold" />
            <span>{me ? (me.remainingToday > 0 ? "Upload Today's Story" : "Come Back Tomorrow (12 AM IST)") : "Join Daily Diaries →"}</span>
          </button>
        </div>
      </section>

      {/* UPLOAD MODAL */}
      <Sheet open={uploadOpen} onClose={() => setUploadOpen(false)} label="Upload Daily Diary">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h3 className="text-xl font-black text-ink">Share Today&rsquo;s Diary</h3>
              <p className="text-xs text-mute">
                1 submission per day · Participant {me?.participant.participantCode}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="grid size-9 place-items-center rounded-full border border-line"
              aria-label="Close upload dialog"
            >
              <XIcon size={16} />
            </button>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4"
            className="hidden"
            onChange={(e) => handleSelectFile(e.target.files?.[0])}
          />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-[6px] border-2 border-dashed border-line bg-mist/40 p-6 text-center hover:border-ink"
          >
            {previewUrl ? (
              isVideo ? (
                <video src={previewUrl} controls className="max-h-64 rounded-[4px]" />
              ) : (
                <img src={previewUrl} alt="Diary preview" className="max-h-64 rounded-[4px] object-contain" />
              )
            ) : (
              <>
                <UploadSimpleIcon size={28} className="text-ink" />
                <span className="mt-2 text-sm font-bold text-ink">Choose 1 Photo or Short MP4 Video</span>
                <span className="mt-0.5 text-xs text-mute">JPG, PNG, WebP (up to 15 MB) or MP4 (up to 30 MB)</span>
              </>
            )}
          </button>

          <div>
            <label className="block text-xs font-bold text-ink uppercase">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 h-11 w-full rounded-[4px] border border-line bg-white px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink uppercase">Caption</label>
            <textarea
              rows={3}
              maxLength={280}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="What made today special at COLOURS ’27?"
              className="mt-1 w-full rounded-[4px] border border-line p-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink uppercase">Hashtags (Optional)</label>
            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#COLOURS27 #AdityaUniversity"
              className="mt-1 h-11 w-full rounded-[4px] border border-line px-3 text-sm"
            />
          </div>

          {uploadError && <p className="text-xs font-semibold text-music">{uploadError}</p>}

          <button
            type="button"
            disabled={uploadBusy}
            onClick={() => void handlePublish()}
            className="h-12 w-full rounded-full bg-ink text-xs font-extrabold tracking-wider text-white uppercase hover:bg-soot disabled:opacity-60"
          >
            {uploadBusy ? (uploadPct !== null ? `Uploading ${uploadPct}%…` : "Publishing…") : "Publish Daily Diary →"}
          </button>
        </div>
      </Sheet>

      {/* VIEWER MODAL */}
      <Sheet open={Boolean(viewer)} onClose={() => setViewer(null)} label="View Daily Diary">
        {viewer && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="rounded-[4px] bg-ink px-2.5 py-1 font-mono text-xs font-black text-white">
                  {viewer.participantCode}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: viewer.categoryColor || "#101114" }}
                >
                  {viewer.categoryName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewer(null)}
                className="grid size-9 place-items-center rounded-full border border-line"
                aria-label="Close diary viewer"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="overflow-hidden rounded-[6px] bg-ink">
              {viewer.mediaType === "video" ? (
                <video src={viewer.mediaUrl} controls autoPlay playsInline className="max-h-[65svh] w-full object-contain" />
              ) : (
                <img src={viewer.mediaUrl} alt={viewer.caption} className="max-h-[65svh] w-full object-contain" />
              )}
            </div>

            <p className="text-sm text-ink">{viewer.caption}</p>
            {viewer.hashtags.length > 0 && (
              <p className="font-mono text-xs font-semibold text-art">{viewer.hashtags.join(" ")}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <span className="inline-flex items-center gap-1 text-xs text-mute">
                <CalendarBlankIcon size={14} /> {viewer.submissionDateIst}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleLike(viewer)}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-bold",
                    viewer.liked ? "border-dance bg-dance text-white" : "border-line text-ink",
                  )}
                >
                  <HeartIcon size={15} weight={viewer.liked ? "fill" : "regular"} />
                  <span>{viewer.likesCount}</span>
                </button>
                <span className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-semibold text-mute">
                  <EyeIcon size={15} /> {viewer.viewsCount}
                </span>
                <button
                  type="button"
                  onClick={() => void handleShare(viewer)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs font-semibold text-ink hover:border-ink"
                >
                  <ShareNetworkIcon size={15} /> Share
                </button>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function DiaryCard({
  item,
  onOpen,
  onLike,
  onShare,
}: {
  item: DiarySubmission;
  onOpen: (item: DiarySubmission) => void;
  onLike: (item: DiarySubmission) => void;
  onShare: (item: DiarySubmission) => void;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-[6px] border border-line bg-white transition hover:border-ink/40">
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="relative aspect-[4/5] w-full overflow-hidden bg-soot text-left"
      >
        {item.mediaType === "video" ? (
          <video src={item.mediaUrl} muted playsInline loop className="h-full w-full object-cover" />
        ) : (
          <img src={item.mediaUrl} alt={item.caption} loading="lazy" className="h-full w-full object-cover" />
        )}
        <span className="absolute left-3 top-3 rounded-[4px] bg-white/95 px-2.5 py-1 font-mono text-[11px] font-black text-ink shadow-xs">
          {item.participantCode}
        </span>
        {item.featuredStatus && (
          <span className="absolute right-3 top-3 rounded-full bg-food px-2.5 py-1 text-[10px] font-black text-ink uppercase">
            Featured
          </span>
        )}
        <span
          className="absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[10px] font-bold text-white"
          style={{ backgroundColor: item.categoryColor || "#101114" }}
        >
          {item.categoryName}
        </span>
      </button>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="line-clamp-2 text-sm font-medium text-ink">{item.caption}</p>
          {item.hashtags.length > 0 && (
            <p className="mt-1 truncate font-mono text-[11px] text-art">{item.hashtags.join(" ")}</p>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs">
          <span className="text-mute">{item.submissionDateIst}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onLike(item)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold",
                item.liked ? "bg-dance text-white" : "bg-mist text-ink hover:bg-line",
              )}
            >
              <HeartIcon size={13} weight={item.liked ? "fill" : "regular"} />
              <span>{item.likesCount}</span>
            </button>
            <span className="inline-flex items-center gap-1 text-mute">
              <EyeIcon size={13} /> {item.viewsCount}
            </span>
            <button
              type="button"
              aria-label="Share diary post"
              onClick={() => onShare(item)}
              className="rounded-full p-1 text-mute hover:text-ink"
            >
              <ShareNetworkIcon size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
