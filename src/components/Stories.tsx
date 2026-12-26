import { CameraIcon, EyeIcon, HeartIcon, ImageIcon, MapPinIcon, PlusIcon, RowsIcon, SquaresFourIcon, TrashIcon, TrophyIcon, UsersIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { PLACE, PLACES, type PlaceId } from "@/data/places";
import { STRAND, STRANDS, tint, type StrandId } from "@/data/strands";
import { useApp } from "@/lib/appContext";
import { useFestival } from "@/lib/festival";
import {
  createRemoteStory,
  deleteRemoteStory,
  fetchPublicContest,
  fetchStories,
  incrementRemoteView,
  readSeen,
  resolveStoryMediaType,
  seedStories,
  setLovedId,
  timeAgo,
  toggleRemoteLove,
  uploadStoryMediaChunked,
  writeSeen,
  type PhotoContestData,
  type Story,
} from "@/lib/stories";
import { useCountdown } from "./ContestPopup";
import { cn } from "@/utils/cn";
import { EmptyBlock, LoadingBlock } from "./StatusViews";
import { FoodStoryContestSection } from "./FoodStoryContestSection";
import { Sheet, Title } from "./ui";
import { Link } from "@/lib/router";

const media = (s: Story) => ({
  src: s.src,
  poster: s.stock
    ? `https://images.pexels.com/photos/${s.stock}/pexels-photo-${s.stock}.jpeg?auto=compress&cs=tinysrgb&w=900`
    : undefined,
});

function Frame({ story, eager }: { story: Story; eager: boolean }) {
  const { src, poster } = media(story);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-(--c)"
      style={tint(story.strand)}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {src || poster ? (
        story.mediaType === "video" && src ? (
          <video
            src={src}
            autoPlay
            muted
            loop
            playsInline
            controls
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <img
            src={src ?? poster}
            alt={story.alt ?? (story.text || "COLOURS 2027 festival photo")}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )
      ) : (
        <span className="absolute inset-x-2 top-8 bottom-24 opacity-30 [--sw:26px]" aria-hidden="true">
          <span className="block h-full w-full">
            {STRAND[story.strand].letter && <GlyphS ch={STRAND[story.strand].letter} />}
          </span>
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-black/85 to-transparent" />
    </div>
  );
}

/* The strand letter as a fallback, drawn from the wordmark's paths. */
function GlyphS({ ch }: { ch: string }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="block h-full w-full overflow-visible">
      <path d={LETTER[ch]} fill="none" stroke="currentColor" strokeLinecap="square" vectorEffect="non-scaling-stroke" style={{ strokeWidth: "var(--sw)" }} />
    </svg>
  );
}
const LETTER: Record<string, string> = {
  C: "M100 27C100 9 80 0 50 0C19 0 0 19 0 50C0 81 19 100 50 100C80 100 100 91 100 73",
  O: "M50 0C81 0 100 19 100 50C100 81 81 100 50 100C19 100 0 81 0 50C0 19 19 0 50 0Z",
  L: "M0 0V100H100",
  U: "M0 0V52C0 82 19 100 50 100C81 100 100 82 100 52V0",
  R: "M0 100V0H54C84 0 100 9 100 27C100 45 84 54 54 54H0M54 54C86 54 100 64 100 84V100",
  S: "M100 25C100 8 80 0 50 0C19 0 0 8 0 26C0 43 17 47 50 50C83 53 100 57 100 74C100 92 81 100 50 100C20 100 0 92 0 75",
};

function Compose({
  open,
  onClose,
  onPosted,
  contestLive,
  contestHashtag,
}: {
  open: boolean;
  onClose: () => void;
  onPosted: (story: Story) => void;
  contestLive: boolean;
  contestHashtag: string;
}) {
  const { bundle, showToast } = useApp();
  const stalls = bundle?.stalls ?? [];
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [strand, setStrand] = useState<StrandId>("food");
  const [place, setPlace] = useState<PlaceId | "">("");
  const [stallId, setStallId] = useState("");
  const [foodItem, setFoodItem] = useState("");
  const [contestEntry, setContestEntry] = useState(contestLive);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedIsVideo, setSelectedIsVideo] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [composeError, setComposeError] = useState<string | null>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setContestEntry(contestLive);
  }, [contestLive]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    setComposeError(null);
    const mime = resolveStoryMediaType(file);
    if (!mime) {
      setComposeError("Only JPG, PNG, WEBP photos or MP4, WEBM short videos are supported.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setSelectedIsVideo(mime.startsWith("video/"));
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setSelectedIsVideo(false);
    setPreviewUrl(null);
  };

  const submit = async () => {
    if (busy) return;
    setComposeError(null);
    if (!text.trim() && !selectedFile) {
      setComposeError("Write a caption or select a photo/video before posting.");
      return;
    }
    if (contestEntry && !selectedFile) {
      setComposeError("Food Story Contest entries require a food photo or short video.");
      return;
    }

    setBusy(true);
    setUploadPct(selectedFile ? 0 : null);
    try {
      let imageUrl: string | undefined;
      let mediaType: "image" | "video" = "image";
      if (selectedFile) {
        const uploaded = await uploadStoryMediaChunked(selectedFile, (pct) => setUploadPct(pct));
        imageUrl = uploaded.url;
        mediaType = uploaded.mediaType;
      }
      const chosenStall = stalls.find((s) => s.id === stallId);
      const created = await createRemoteStory({
        name: name.trim() || "Guest",
        text: text.trim(),
        strand,
        place: place || undefined,
        imageUrl,
        mediaType,
        stallId: chosenStall?.id || undefined,
        stallName: chosenStall?.name || undefined,
        foodItem: foodItem.trim() || undefined,
        contestEntry,
        contestTag: contestEntry ? contestHashtag : undefined,
      });
      onPosted(created);
      setText("");
      setFoodItem("");
      clearPhoto();
      setUploadPct(null);
      onClose();
      showToast(contestEntry ? "Contest entry posted! Good luck!" : "Posted! Your story is now live.");
    } catch (err) {
      setComposeError(err instanceof Error ? err.message : "Could not upload story. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} label="Post a photo story">
      <div className="p-5 pb-8 md:p-7">
        <h3 className="text-3xl leading-none font-semibold tracking-[-0.02em] font-stretch-110%">Post a photo</h3>
        <p className="mt-2 leading-snug text-mute">
          Share an original JPG, PNG, or WEBP photo from the grounds. It stays live for 24 hours.
        </p>

        <label className="mt-6 block">
          <span className="text-[0.9375rem] font-semibold">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            placeholder="Sravani"
            className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink"
          />
        </label>

        <label className="mt-4 block">
          <span className="text-[0.9375rem] font-semibold">What just happened?</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={140}
            rows={3}
            placeholder="Fifth plate of punugulu, no regrets."
            className="mt-1.5 w-full rounded-[3px] border border-line p-3 outline-offset-2 outline-ink"
          />
          <span className="mt-1 block text-right text-[0.9375rem] text-mute">{text.length}/140</span>
        </label>

        <fieldset className="mt-4">
          <legend className="text-[0.9375rem] font-semibold">Colour</legend>
          <div className="mt-2 flex gap-2">
            {STRANDS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={strand === s.id}
                aria-label={s.name}
                onClick={() => setStrand(s.id)}
                className={cn(
                  "h-11 w-11 rounded-[3px] transition-transform",
                  strand === s.id ? "scale-110 ring-2 ring-ink ring-offset-2" : "hover:scale-105",
                )}
                style={{ background: s.hex }}
              />
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block">
          <span className="text-[0.9375rem] font-semibold">Where are you?</span>
          <select
            value={place}
            onChange={(e) => setPlace(e.target.value as PlaceId | "")}
            className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink"
          >
            <option value="">Not saying</option>
            {PLACES.filter((p) => p.kind !== "service").map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <input
            ref={galleryInput}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInput}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              handleFileSelected(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => galleryInput.current?.click()}
            className="inline-flex h-12 items-center gap-2 rounded-[3px] border border-ink/25 px-4 text-sm font-semibold hover:border-ink disabled:opacity-50"
          >
            <ImageIcon size={18} weight="bold" />
            <span>{selectedFile ? "Change media" : "Photo / Video"}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => cameraInput.current?.click()}
            className="inline-flex h-12 items-center gap-2 rounded-[3px] border border-ink/25 px-4 text-sm font-semibold hover:border-ink disabled:opacity-50"
          >
            <CameraIcon size={18} weight="bold" />
            <span>Camera</span>
          </button>
          {previewUrl && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={clearPhoto}
                className="h-12 px-1 text-sm font-semibold text-mute underline underline-offset-4 hover:text-ink"
              >
                Remove
              </button>
              {selectedIsVideo ? (
                <video src={previewUrl} muted playsInline className="h-12 w-12 rounded-[3px] object-cover" />
              ) : (
                <img src={previewUrl} alt="Selected preview" className="h-12 w-12 rounded-[3px] object-cover" />
              )}
            </>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[0.9375rem] font-semibold">Food Stall</span>
            <select
              value={stallId}
              onChange={(e) => setStallId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[3px] border border-line px-3 text-sm outline-offset-2 outline-ink"
            >
              <option value="">Select stall (optional)</option>
              {stalls.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.stallNumber ? `#${st.stallNumber} · ` : ""}{st.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[0.9375rem] font-semibold">Food Item</span>
            <input
              value={foodItem}
              onChange={(e) => setFoodItem(e.target.value)}
              maxLength={80}
              placeholder="e.g., Dum Biryani"
              className="mt-1.5 h-11 w-full rounded-[3px] border border-line px-3 text-sm outline-offset-2 outline-ink"
            />
          </label>
        </div>

        {contestLive && (
          <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-[4px] border border-[#FF3B81]/30 bg-[#FF3B81]/5 p-3">
            <div>
              <p className="text-sm font-bold text-ink">Enter Food Story Contest</p>
              <p className="text-xs text-mute">Includes official tag {contestHashtag}</p>
            </div>
            <input
              type="checkbox"
              checked={contestEntry}
              onChange={(e) => setContestEntry(e.target.checked)}
              className="h-5 w-5 accent-[#861F35]"
            />
          </label>
        )}

        {busy && uploadPct !== null && (
          <div className="mt-4">
            <div className="flex justify-between text-xs font-semibold text-mute">
              <span>Uploading original photo…</span>
              <span>{uploadPct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist">
              <div className="h-full bg-ink transition-all duration-200" style={{ width: `${uploadPct}%` }} />
            </div>
          </div>
        )}

        {composeError && (
          <p role="alert" className="mt-4 rounded-[3px] border border-music/30 bg-music/5 px-3 py-2 text-sm font-medium text-music">
            {composeError}
          </p>
        )}

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="h-12 flex-1 rounded-[3px] bg-ink px-5 font-semibold text-white hover:bg-soot disabled:opacity-50"
          >
            {busy ? (uploadPct !== null ? `Uploading ${uploadPct}%…` : "Posting…") : "Post it"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-12 rounded-[3px] border border-ink/25 px-5 font-semibold hover:border-ink disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function Reel({
  story,
  seen,
  eager,
  onNext,
  onLove,
  onDelete,
  onMap,
}: {
  story: Story;
  seen: boolean;
  eager: boolean;
  onNext: () => void;
  onLove: () => void;
  onDelete: () => void;
  onMap: () => void;
}) {
  const strand = STRAND[story.strand];
  return (
    <article
      className="relative flex h-full w-full shrink-0 snap-center snap-always flex-col overflow-hidden bg-soot text-white md:snap-align-none"
      style={tint(story.strand)}
    >
      <button type="button" onClick={onNext} aria-label="Next story" className="absolute inset-0 z-10" />

      <div className="absolute inset-0">
        <Frame story={story} eager={eager} />
      </div>

      <div className="relative z-20 flex items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold text-(--on)",
              seen ? "ring-1 ring-white/40" : "ring-2 ring-white ring-offset-2 ring-offset-black/40",
            )}
            style={{ background: strand.hex }}
          >
            {story.name[0]}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate font-semibold">{story.name}</p>
            <p className="text-[0.8125rem] text-white/75">{timeAgo(story.at)} ago</p>
          </div>
        </div>
        {story.mine && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            aria-label="Delete your story"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-black/65 px-3.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-music"
          >
            <TrashIcon size={15} weight="bold" />
            <span>Delete</span>
          </button>
        )}
      </div>

      <div className="relative z-20 mt-auto p-4 pb-5">
        {story.text && <p className="text-[1.125rem] leading-snug font-medium">{story.text}</p>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[0.875rem] text-white/80">
          {story.place ? (
            <button type="button" onClick={onMap} className="inline-flex items-center gap-1 font-medium hover:text-white">
              <MapPinIcon size={15} weight="bold" />
              <span>{PLACE[story.place]?.name ?? story.place}</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <EyeIcon size={16} weight="bold" />
              {story.views}
            </span>
            <button
              type="button"
              onClick={onLove}
              aria-pressed={story.loved}
              className="inline-flex items-center gap-1 font-semibold hover:text-white"
            >
              <HeartIcon size={16} weight={story.loved ? "fill" : "bold"} />
              {story.loves}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function Stories() {
  const { showOnMap } = useFestival();
  const { user, authLoading, showToast } = useApp();
  const [stories, setStories] = useState<Story[]>([]);
  const [loadingStories, setLoadingStories] = useState(false);
  const [seen, setSeen] = useState<string[]>(readSeen);
  const [composing, setComposing] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "swipe" | "contest">("grid");
  const [contestData, setContestData] = useState<PhotoContestData | null>(null);
  const [contestLoading, setContestLoading] = useState(false);
  const [contestHighlight, setContestHighlight] = useState(false);
  const [index, setIndex] = useState(0);
  const feed = useRef<HTMLDivElement>(null);

  const countdownTarget =
    contestData?.phase === "upcoming" ? contestData.config.startsAt : contestData?.config.endsAt;
  const countdown = useCountdown(countdownTarget);
  const uploadsLocked = contestData?.phase === "upcoming";

  useEffect(() => {
    let active = true;
    const loadContest = (showLoader: boolean) => {
      if (showLoader) setContestLoading(true);
      fetchPublicContest()
        .then((res) => {
          if (active) setContestData(res);
        })
        .catch(() => {})
        .finally(() => {
          if (active && showLoader) setContestLoading(false);
        });
    };
    loadContest(true);
    const onAuthChanged = () => loadContest(false);
    window.addEventListener("colours-contest-auth-changed", onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener("colours-contest-auth-changed", onAuthChanged);
    };
  }, [viewMode]);

  useEffect(() => {
    const onFocusContest = () => {
      setViewMode("contest");
      setContestHighlight(true);
      document.getElementById("stories")?.scrollIntoView({ behavior: "smooth" });
      window.setTimeout(() => setContestHighlight(false), 2600);
    };
    window.addEventListener("colours-focus-contest", onFocusContest);
    return () => window.removeEventListener("colours-focus-contest", onFocusContest);
  }, []);

  useEffect(() => {
    if (!user) {
      setStories([]);
      return;
    }
    let active = true;
    setLoadingStories(true);
    fetchStories()
      .then((list) => {
        if (active) setStories(list);
      })
      .catch(() => {
        if (active) setStories(seedStories());
      })
      .finally(() => {
        if (active) setLoadingStories(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const current = stories[index];

  const handlePosted = (created: Story) => {
    setStories((prev) => [created, ...prev].sort((a, b) => b.at - a.at));
    setIndex(0);
    requestAnimationFrame(() => {
      feed.current?.scrollTo({ top: 0, left: 0, behavior: "smooth" });
    });
  };

  const remember = (id: string) => {
    if (seen.includes(id)) return;
    const next = [...seen, id];
    writeSeen(next);
    setSeen(next);
  };

  const markView = (story: Story) => {
    if (readSeen().includes(`v${story.id}`)) return;
    writeSeen([...readSeen(), `v${story.id}`]);
    setStories((prev) => prev.map((s) => (s.id === story.id ? { ...s, views: s.views + 1 } : s)));
    void incrementRemoteView(story.id);
  };

  const scrollTo = (i: number) => {
    const el = feed.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  };
  const go = (i: number) => {
    const next = Math.max(0, Math.min(stories.length - 1, i));
    setIndex(next);
    scrollTo(next);
  };

  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const i = Array.from(el.children).indexOf(e.target as HTMLElement);
          if (i < 0) return;
          setIndex(i);
          const item = stories[i];
          if (item) {
            remember(item.id);
            markView(item);
          }
        });
      },
      { root: el, threshold: 0.7 },
    );
    Array.from(el.children).forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [stories]);

  const loveStory = async (target: Story) => {
    const nextLoved = !target.loved;
    setLovedId(target.id, nextLoved);
    setStories((prev) =>
      prev.map((s) =>
        s.id === target.id ? { ...s, loves: Math.max(0, s.loves + (nextLoved ? 1 : -1)), loved: nextLoved } : s,
      ),
    );
    const synced = await toggleRemoteLove(target.id);
    if (synced) {
      setLovedId(target.id, synced.loved);
      setStories((prev) =>
        prev.map((s) => (s.id === target.id ? { ...s, loves: synced.loves, loved: synced.loved } : s)),
      );
    }
  };
  const love = () => current && loveStory(current);

  const openSwipeAt = (i: number) => {
    setViewMode("swipe");
    setIndex(i);
    requestAnimationFrame(() => scrollTo(i));
  };

  return (
    <section id="stories" aria-labelledby="stories-title" className="bg-mist px-4 py-16 md:px-8 md:py-24">
      <div className="mb-7 hidden flex-wrap items-end justify-between gap-x-10 gap-y-4 md:mb-10 md:flex">
        <div>
          <Title>
            <span id="stories-title">Posted now</span>
          </Title>
          <p className="mt-4 max-w-[34rem] text-lg leading-snug text-mute md:mt-6 md:text-xl">
            Photos and moments from the grounds. Anything you add stays for 24 hours and then fades away.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {user && (
            <p className="text-[0.9375rem] font-semibold uppercase tracking-[0.14em] text-mute">
              {stories.length} posts in the last day
            </p>
          )}
          <div role="tablist" aria-label="Stories view mode" className="inline-flex rounded-[4px] border border-line bg-white p-1">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-[3px] px-3 text-xs font-semibold transition-colors",
                  viewMode === "grid" ? "bg-ink text-white" : "text-mute hover:text-ink",
                )}
              >
                <SquaresFourIcon size={15} weight="bold" />
                <span>Feed Grid</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "swipe"}
                onClick={() => openSwipeAt(index)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-[3px] px-3 text-xs font-semibold transition-colors",
                  viewMode === "swipe" ? "bg-ink text-white" : "text-mute hover:text-ink",
                )}
              >
                <RowsIcon size={15} weight="bold" />
                <span>Swipe</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "contest"}
                onClick={() => setViewMode("contest")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-[3px] px-3 text-xs font-semibold transition-colors",
                  viewMode === "contest" ? "bg-ink text-white" : "text-mute hover:text-ink",
                )}
              >
                <TrophyIcon size={15} weight="bold" />
                <span>Contest</span>
              </button>
            </div>
          </div>
      </div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:hidden">
        <div>
          <h2 id="stories-title" className="text-4xl leading-none font-semibold tracking-[-0.03em] font-stretch-115%">
            Posted now
          </h2>
          <p className="mt-2 text-[0.9375rem] leading-snug text-mute">
            {user ? `${stories.length} photo stories in the last day.` : "Sign in to view and post festival photo stories, or open Contest."}
          </p>
        </div>
        <div role="tablist" aria-label="Stories view mode mobile" className="inline-flex rounded-[4px] border border-line bg-white p-1">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-[3px] px-2.5 text-xs font-semibold transition-colors",
                viewMode === "grid" ? "bg-ink text-white" : "text-mute hover:text-ink",
              )}
            >
              <SquaresFourIcon size={14} weight="bold" />
              <span>Feed Grid</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "swipe"}
              onClick={() => openSwipeAt(index)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-[3px] px-2.5 text-xs font-semibold transition-colors",
                viewMode === "swipe" ? "bg-ink text-white" : "text-mute hover:text-ink",
              )}
            >
              <RowsIcon size={14} weight="bold" />
              <span>Swipe</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "contest"}
              onClick={() => setViewMode("contest")}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-[3px] px-2.5 text-xs font-semibold transition-colors",
                viewMode === "contest" ? "bg-ink text-white" : "text-mute hover:text-ink",
              )}
            >
              <TrophyIcon size={14} weight="bold" />
              <span>Contest</span>
            </button>
          </div>
      </div>

      {/* Live Stories & Contest Dashboard */}
      <div
        aria-label="Stories and Contest Dashboard"
        className="mb-6 rounded-[4px] border border-line bg-white p-4 sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-block size-2 rounded-full bg-sport" aria-hidden="true" />
            <span className="text-[11px] font-bold tracking-[0.14em] text-ink uppercase">
              Stories &amp; Contest Live Dashboard
            </span>
          </div>
          {viewMode !== "contest" && (
            <button
              type="button"
              onClick={() => setViewMode("contest")}
              className="inline-flex items-center gap-1 rounded-[3px] bg-ink px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-ink/85"
            >
              <TrophyIcon size={12} weight="fill" />
              <span>Join Contest →</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[3px] border border-line bg-mist/60 px-3.5 py-3">
            <div className="flex items-center justify-between text-mute">
              <span className="text-[10px] font-bold tracking-wider uppercase">Participants</span>
              <UsersIcon size={15} weight="bold" className="text-art" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink sm:text-[1.65rem]">
              {(contestData?.stats?.totalParticipants ?? 0).toLocaleString("en-IN")}
            </p>
            <p className="mt-0.5 text-[11px] text-mute">Registered IDs</p>
          </div>
          <div className="rounded-[3px] border border-line bg-mist/60 px-3.5 py-3">
            <div className="flex items-center justify-between text-mute">
              <span className="text-[10px] font-bold tracking-wider uppercase">Contest Stories</span>
              <CameraIcon size={15} weight="bold" className="text-food" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink sm:text-[1.65rem]">
              {(contestData?.stats?.totalContestStories ?? 0).toLocaleString("en-IN")}
            </p>
            <p className="mt-0.5 text-[11px] text-mute">Approved entries</p>
          </div>
          <div className="rounded-[3px] border border-line bg-mist/60 px-3.5 py-3">
            <div className="flex items-center justify-between text-mute">
              <span className="text-[10px] font-bold tracking-wider uppercase">Total Likes</span>
              <HeartIcon size={15} weight="fill" className="text-dance" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink sm:text-[1.65rem]">
              {(contestData?.stats?.totalLikes ?? 0).toLocaleString("en-IN")}
            </p>
            <p className="mt-0.5 text-[11px] text-mute">Across contest</p>
          </div>
          <div className="rounded-[3px] border border-line bg-mist/60 px-3.5 py-3">
            <div className="flex items-center justify-between text-mute">
              <span className="text-[10px] font-bold tracking-wider uppercase">Valid Views</span>
              <EyeIcon size={15} weight="bold" className="text-music" />
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-ink sm:text-[1.65rem]">
              {(contestData?.stats?.totalViews ?? 0).toLocaleString("en-IN")}
            </p>
            <p className="mt-0.5 text-[11px] text-mute">Unique views</p>
          </div>
        </div>
      </div>

      {viewMode === "contest" ? (
        <div className="space-y-8">
          {contestData && contestData.config.active && contestData.phase !== "disabled" && (
            <div
              className={cn(
                "overflow-hidden rounded-[4px] border bg-white text-ink transition-all duration-500",
                contestHighlight ? "border-ink ring-2 ring-ink/30" : "border-line",
              )}
            >
              <div className="grid h-1.5 w-full grid-cols-7" aria-hidden="true">
                <span className="bg-dance" />
                <span className="bg-food" />
                <span className="bg-art" />
                <span className="bg-music" />
                <span className="bg-sport" />
                <span className="bg-stage" />
                <span className="bg-fiesta" />
              </div>
              <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.2fr_1fr] lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase",
                        contestData.phase === "live"
                          ? "bg-music text-white"
                          : contestData.phase === "upcoming"
                            ? "bg-food text-ink"
                            : "bg-mist text-mute",
                      )}
                    >
                      <TrophyIcon size={13} weight="fill" />
                      {contestData.phase === "live"
                        ? "Contest Live Now"
                        : contestData.phase === "upcoming"
                          ? "Upcoming Food Story Contest"
                          : "Contest Ended"}
                    </span>
                    <span className="font-mono text-xs font-semibold text-art">{contestData.config.hashtag}</span>
                  </div>
                  <h3 className="mt-3 text-2xl font-semibold tracking-[-0.02em] font-stretch-110% text-ink sm:text-3xl">
                    {contestData.config.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-mute">{contestData.config.rules}</p>
                  <p className="mt-2 text-xs text-mute">
                    {new Date(contestData.config.startsAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    {" — "}
                    {new Date(contestData.config.endsAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    {" · "}
                    Score = Likes × {contestData.config.likeWeight} + Views × {contestData.config.viewWeight}
                  </p>
                </div>

                <div className="space-y-3 rounded-[4px] border border-line bg-mist p-4">
                  <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-mute uppercase">
                    <span>
                      {contestData.phase === "upcoming"
                        ? "Contest Starts In"
                        : contestData.phase === "live"
                          ? "Contest Ends In"
                          : "Contest Window Complete"}
                    </span>
                    <span>{contestData.windowLabel}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { label: "Days", val: countdown.days },
                      { label: "Hours", val: countdown.hours },
                      { label: "Minutes", val: countdown.minutes },
                      { label: "Seconds", val: countdown.seconds },
                    ].map((u) => (
                      <div key={u.label} className="rounded-[3px] border border-line bg-white py-2">
                        <div className="text-xl font-bold tabular-nums text-ink sm:text-2xl">
                          {String(u.val).padStart(2, "0")}
                        </div>
                        <div className="text-[10px] font-semibold tracking-wider text-mute uppercase">
                          {u.label}
                        </div>
                      </div>
                    ))}
                  </div>
                  {contestData.phase !== "live" && (
                    <button
                      type="button"
                      disabled
                      className="h-11 w-full cursor-not-allowed rounded-[3px] border border-line bg-white text-xs font-semibold text-mute"
                    >
                      {contestData.phase === "upcoming"
                        ? `Submissions Open ${new Date(contestData.config.startsAt).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}`
                        : "Contest Submissions Closed"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {contestData && (
            <div className="rounded-[4px] border border-line bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.14em] text-art uppercase">
                    {contestData.phase === "upcoming" ? "Before Contest Starts · Visual Guide" : "How to Add Your Food Story"}
                  </p>
                  <h3 className="mt-1 text-xl font-semibold text-ink">
                    {contestData.phase === "upcoming"
                      ? "Preview: How posting works once the timer ends"
                      : "3 quick steps to post your Food Story"}
                  </h3>
                </div>
                <span className="rounded-[3px] bg-mist px-2.5 py-1 text-xs font-semibold text-ink">
                  {contestData.phase === "upcoming" ? "Posting locked until Jan 7" : "Uploads unlocked now"}
                </span>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div className="flex flex-col rounded-[4px] border border-line bg-mist/50 p-4">
                  <div className="mb-3 rounded-[4px] border border-line bg-white p-3 shadow-2xs">
                    <p className="text-[10px] font-bold tracking-wider text-art uppercase">Screen 1 · Register</p>
                    <div className="mt-2 flex items-center gap-1.5 rounded-[3px] border border-line bg-mist px-2.5 py-1.5 text-xs">
                      <span className="font-bold text-ink">+91</span>
                      <span className="text-mute">98765 43210</span>
                    </div>
                    <div className="mt-2 rounded-[3px] bg-ink py-1.5 text-center text-[11px] font-bold text-white">
                      Get Participant ID → C27-P•••••
                    </div>
                  </div>
                  <p className="text-sm font-bold text-ink">1. Register with Mobile</p>
                  <p className="mt-1 text-xs text-mute">
                    Open right now before the countdown ends to claim your permanent Participant ID.
                  </p>
                </div>

                <div className="flex flex-col rounded-[4px] border border-line bg-mist/50 p-4">
                  <div className="mb-3 rounded-[4px] border border-line bg-white p-3 shadow-2xs">
                    <p className="text-[10px] font-bold tracking-wider text-food uppercase">Screen 2 · Upload Food</p>
                    <div className="mt-2 flex items-center justify-between rounded-[3px] border border-dashed border-line bg-mist px-2.5 py-2 text-[11px] text-mute">
                      <span>📷 Photo / Short Video</span>
                      <span className="font-mono font-semibold text-ink">Stall #042</span>
                    </div>
                    <div className="mt-2 rounded-[3px] bg-food py-1.5 text-center text-[11px] font-bold text-ink">
                      {contestData.config.hashtag}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-ink">2. Capture &amp; Tag Stall</p>
                  <p className="mt-1 text-xs text-mute">
                    When the timer reaches zero, tap <strong>Your story</strong> or <strong>Submit Food Story</strong>, select the stall &amp; dish, and upload.
                  </p>
                </div>

                <div className="flex flex-col rounded-[4px] border border-line bg-mist/50 p-4">
                  <div className="mb-3 rounded-[4px] border border-line bg-white p-3 shadow-2xs">
                    <p className="text-[10px] font-bold tracking-wider text-sport uppercase">Screen 3 · Go Live</p>
                    <div className="mt-2 flex items-center justify-between rounded-[3px] border border-line bg-mist px-2.5 py-2 text-[11px]">
                      <span className="font-mono font-bold text-ink">#1 · C27-P•••••</span>
                      <span className="font-semibold text-dance">♥ Likes · 👁 Views</span>
                    </div>
                    <div className="mt-2 rounded-[3px] bg-sport py-1.5 text-center text-[11px] font-bold text-white">
                      3 Stories / Day · Live Leaderboard
                    </div>
                  </div>
                  <p className="text-sm font-bold text-ink">3. Climb Leaderboard</p>
                  <p className="mt-1 text-xs text-mute">
                    After Jan 7 starts, your food stories appear live for visitors to view, like, and vote.
                  </p>
                </div>
              </div>
            </div>
          )}

          {contestData && <FoodStoryContestSection contestData={contestData} />}

          <div className="grid gap-4 rounded-[4px] border border-line bg-white p-5 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-xs font-bold tracking-widest text-art uppercase">
                {contestData?.contestDate ?? "Today"} · {contestData?.windowLabel ?? "12:00 AM – 11:59 PM IST"}
              </p>
              <h3 className="mt-1 text-2xl font-semibold text-ink">
                {contestData?.config.title ?? "Daily Photo Contest"}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-mute">
                {contestData?.config.rules ??
                  "One contest per calendar day (12:00 AM – 11:59 PM IST). One like per verified user per photo. All entries undergo suspicious-activity review before winners are finalized."}
              </p>
            </div>
            <div className="overflow-hidden rounded-[4px] border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-mist text-xs font-semibold uppercase text-mute">
                  <tr>
                    <th className="px-3 py-2">Rank</th>
                    <th className="px-3 py-2 text-right">Prize</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr>
                    <td className="px-3 py-2 font-semibold">🥇 1st</td>
                    <td className="px-3 py-2 text-right font-semibold">{contestData?.config.prize1 ?? "Admin configured"}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold">🥈 2nd</td>
                    <td className="px-3 py-2 text-right font-semibold">{contestData?.config.prize2 ?? "Admin configured"}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold">🥉 3rd</td>
                    <td className="px-3 py-2 text-right font-semibold">{contestData?.config.prize3 ?? "Admin configured"}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {contestLoading && !contestData ? (
            <LoadingBlock label="Loading daily leaderboard…" rows={1} />
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Leading Now (Live) */}
              <section className="rounded-[4px] border border-line bg-white p-5">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h4 className="font-semibold text-ink">Leading Now</h4>
                  <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold text-mute">Live · Unverified</span>
                </div>
                {contestData?.leadingNow.length ? (
                  <ul className="mt-3 divide-y divide-line">
                    {contestData.leadingNow.map((entry) => (
                      <li key={entry.id} className="flex items-center gap-3 py-2.5">
                        <span className="w-6 shrink-0 text-sm font-bold text-ink">#{entry.rank}</span>
                        {entry.src && (
                          <img src={entry.src} alt={entry.text || entry.name} loading="lazy" className="size-11 shrink-0 rounded-[3px] object-cover" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{entry.name}</p>
                          <p className="truncate text-xs text-mute">
                            {entry.stallName ? `${entry.stallName} · ` : ""}{entry.foodItem || entry.text || "Food entry"}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <div className="font-bold text-ink">{entry.score} pts</div>
                          <div className="text-[11px] text-mute">{entry.loves} ♥ · {entry.views} 👁</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-mute">No photo entries yet today. Post a photo to enter!</p>
                )}
              </section>

              {/* Today's Winners (Final Verified) */}
              <section className="rounded-[4px] border border-line bg-white p-5">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h4 className="font-semibold text-ink">Today&apos;s Winners</h4>
                  <span className="rounded-full bg-sport/10 px-2.5 py-0.5 text-[11px] font-semibold text-sport">Final Verified</span>
                </div>
                {contestData?.todaysWinners.length ? (
                  <ul className="mt-3 space-y-3">
                    {contestData.todaysWinners.map((w) => (
                      <li key={`${w.contest_date}-${w.rank}`} className="flex items-start gap-3 rounded-[4px] border border-line bg-mist/40 p-3">
                        <span className="text-lg leading-none">{w.rank === 1 ? "🥇" : w.rank === 2 ? "🥈" : "🥉"}</span>
                        {w.image_url && (
                          w.media_type === "video" ? (
                            <video src={w.image_url} muted playsInline loop className="size-14 shrink-0 rounded-[3px] object-cover" />
                          ) : (
                            <img src={w.image_url} alt={w.caption || w.author_name} loading="lazy" className="size-14 shrink-0 rounded-[3px] object-cover" />
                          )
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <p className="truncate text-sm font-bold text-ink">{w.author_name}</p>
                            <span className="rounded-full bg-sport/10 px-2 py-0.5 text-[10px] font-bold text-sport">
                              {w.prize}
                            </span>
                          </div>
                          {(w.food_item || w.stall_name) && (
                            <p className="truncate text-xs font-medium text-ink/80">
                              {[w.food_item, w.stall_name].filter(Boolean).join(" @ ")}
                            </p>
                          )}
                          <p className="mt-1 text-[11px] font-semibold text-mute">
                            {w.score ?? w.loves} pts · {w.loves} ♥ · {w.views ?? 0} views
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-mute">
                    Pending Admin verification. Final verified winners are published after the 11:59 PM IST cutoff and suspicious-activity review.
                  </p>
                )}
              </section>

              {/* Past Winners */}
              <section className="rounded-[4px] border border-line bg-white p-5">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h4 className="font-semibold text-ink">Past Winners</h4>
                  <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold text-mute">History</span>
                </div>
                {contestData?.pastWinners.length ? (
                  <ul className="mt-3 space-y-3">
                    {contestData.pastWinners.map((w) => (
                      <li key={`${w.contest_date}-${w.rank}`} className="flex items-start gap-3 rounded-[4px] border border-line bg-mist/40 p-3">
                        <span className="text-lg leading-none">{w.rank === 1 ? "🥇" : w.rank === 2 ? "🥈" : "🥉"}</span>
                        {w.image_url && (
                          w.media_type === "video" ? (
                            <video src={w.image_url} muted playsInline loop className="size-12 shrink-0 rounded-[3px] object-cover" />
                          ) : (
                            <img src={w.image_url} alt={w.caption || w.author_name} loading="lazy" className="size-12 shrink-0 rounded-[3px] object-cover" />
                          )
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-ink">{w.author_name}</p>
                          <p className="truncate text-xs text-mute">
                            {w.contest_date} · {w.prize}
                          </p>
                          {(w.food_item || w.stall_name) && (
                            <p className="truncate text-xs font-medium text-ink/80">
                              {[w.food_item, w.stall_name].filter(Boolean).join(" @ ")}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] font-semibold text-mute">
                            {w.score ?? w.loves} pts · {w.loves} ♥ · {w.views ?? 0} views
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-mute">No past contest history recorded yet.</p>
                )}
              </section>
            </div>
          )}
        </div>
      ) : authLoading || (user && loadingStories && stories.length === 0) ? (
        <LoadingBlock label="Checking your account…" rows={1} />
      ) : !user ? (
        <div className="mx-auto max-w-lg py-6">
          <EmptyBlock
            title="Sign in to view & post stories"
            body="Only signed-in visitors can view posted photos and share moments from the grounds."
            action={
              <Link
                to="/login"
                className="inline-flex h-11 items-center rounded-[3px] bg-ink px-5 text-sm font-semibold text-white hover:bg-soot"
              >
                Sign in to Continue
              </Link>
            }
          />
        </div>
      ) : viewMode === "grid" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-line bg-white p-4">
            <div>
              <p className="font-semibold text-ink">
                {uploadsLocked ? "Photo posting unlocks when the contest timer ends" : "Share your festival moment"}
              </p>
              <p className="text-xs text-mute">
                {uploadsLocked
                  ? `Countdown remaining: ${countdown.days}d ${String(countdown.hours).padStart(2, "0")}h ${String(countdown.minutes).padStart(2, "0")}m ${String(countdown.seconds).padStart(2, "0")}s · Open the Contest tab to register & see the step-by-step upload guide.`
                  : "Original JPG, PNG, or WEBP photos appear in the feed for 24 hours."}
              </p>
            </div>
            {uploadsLocked ? (
              <button
                type="button"
                onClick={() => setViewMode("contest")}
                className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-line bg-mist px-4 text-sm font-semibold text-ink hover:border-ink"
              >
                <TrophyIcon size={16} weight="fill" />
                <span>How to add &amp; Register →</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setComposing(true)}
                className="inline-flex h-11 items-center gap-2 rounded-[3px] bg-ink px-4 text-sm font-semibold text-white hover:bg-soot"
              >
                <PlusIcon size={16} weight="bold" />
                <span>Your story</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {stories.map((s, i) => {
              const { src, poster } = media(s);
              const strand = STRAND[s.strand];
              return (
                <article
                  key={s.id}
                  className="group flex flex-col overflow-hidden rounded-[4px] border border-line bg-white"
                >
                  <button
                    type="button"
                    onClick={() => openSwipeAt(i)}
                    className="relative aspect-[4/5] w-full overflow-hidden bg-soot text-left"
                    style={tint(s.strand)}
                  >
                    {src || poster ? (
                      s.mediaType === "video" && src ? (
                        <video
                          src={src}
                          muted
                          playsInline
                          loop
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={src ?? poster}
                          alt={s.alt ?? (s.text || "COLOURS 2027 photo")}
                          loading={i <= 3 ? "eager" : "lazy"}
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )
                    ) : (
                      <span className="flex h-full w-full items-center justify-center p-4 text-center text-sm font-semibold text-white" style={{ background: strand.hex }}>
                        {s.text}
                      </span>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-linear-to-b from-black/60 to-transparent p-2.5 text-white">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-(--on)"
                          style={{ background: strand.hex }}
                        >
                          {s.name[0]}
                        </span>
                        <span className="truncate text-xs font-semibold">{s.name}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-white/80">{timeAgo(s.at)}</span>
                    </div>
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                    {(s.contestEntry || s.stallName || s.foodItem) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {s.contestEntry && (
                          <span className="rounded-full bg-[#FF3B81]/10 px-2 py-0.5 text-[10px] font-bold text-[#FF3B81]">
                            Contest Entry
                          </span>
                        )}
                        {(s.stallName || s.foodItem) && (
                          <span className="truncate text-[11px] font-semibold text-ink/80">
                            {[s.foodItem, s.stallName].filter(Boolean).join(" @ ")}
                          </span>
                        )}
                      </div>
                    )}
                    {s.text && <p className="line-clamp-2 text-xs leading-snug text-ink">{s.text}</p>}
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs text-mute">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => loveStory(s)}
                          aria-pressed={s.loved}
                          className={cn("inline-flex items-center gap-1 font-semibold hover:text-ink", s.loved && "text-music")}
                        >
                          <HeartIcon size={14} weight={s.loved ? "fill" : "bold"} />
                          <span>{s.loves}</span>
                        </button>
                        <span className="inline-flex items-center gap-1">
                          <EyeIcon size={14} weight="bold" />
                          <span>{s.views}</span>
                        </span>
                      </div>
                      {s.mine ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setStories((prev) => prev.filter((x) => x.id !== s.id));
                            try {
                              await deleteRemoteStory(s.id);
                              showToast("Your story was removed.");
                            } catch {
                              showToast("Could not delete story from server.");
                            }
                          }}
                          aria-label="Delete your story"
                          className="inline-flex items-center gap-1 font-semibold text-music hover:underline"
                        >
                          <TrashIcon size={13} weight="bold" />
                          <span>Delete</span>
                        </button>
                      ) : s.place ? (
                        <button
                          type="button"
                          onClick={() => showOnMap(s.place!)}
                          className="inline-flex items-center gap-1 truncate font-medium hover:text-ink"
                        >
                          <MapPinIcon size={13} weight="bold" />
                          <span className="truncate">{PLACE[s.place]?.name ?? s.place}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
      <div className="relative -mx-4 md:mx-0 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-6">
        <div
          ref={feed}
          data-lenis-prevent
          onContextMenu={(e) => e.preventDefault()}
          className="no-scrollbar flex h-[calc(100svh-11.5rem)] snap-y snap-mandatory flex-col overflow-y-auto overscroll-contain md:h-[46rem] md:snap-x md:snap-mandatory md:flex-row md:overflow-x-auto md:overflow-y-hidden"
        >
          {stories.map((s, i) => (
            <Reel
              key={s.id}
              story={s}
              seen={seen.includes(s.id)}
              eager={i <= 1}
              onNext={() => go(i + 1)}
              onLove={i === index ? love : () => {}}
              onDelete={async () => {
                if (!s.mine) return;
                setStories((prev) => prev.filter((x) => x.id !== s.id));
                try {
                  await deleteRemoteStory(s.id);
                  showToast("Your story was removed.");
                } catch {
                  showToast("Could not delete story from server.");
                }
              }}
              onMap={() => s.place && showOnMap(s.place)}
            />
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-3 md:mt-0 md:justify-between">
          {uploadsLocked ? (
            <button
              type="button"
              onClick={() => setViewMode("contest")}
              className="group flex w-full items-center gap-4 rounded-[3px] border border-line bg-white p-4 text-left md:h-full md:flex-col md:justify-center md:gap-3 md:p-6"
            >
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-mist text-ink">
                <TrophyIcon size={24} weight="fill" />
              </span>
              <span className="text-left md:text-center">
                <span className="block text-lg font-semibold">Unlocks Jan 7</span>
                <span className="block text-[0.9375rem] text-mute">
                  {countdown.days}d {String(countdown.hours).padStart(2, "0")}h {String(countdown.minutes).padStart(2, "0")}m left · View guide
                </span>
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setComposing(true)}
              className="group flex w-full items-center gap-4 rounded-[3px] bg-white p-4 text-left md:h-full md:flex-col md:justify-center md:gap-3 md:p-6"
            >
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform group-hover:scale-105">
                <PlusIcon size={26} weight="bold" />
              </span>
              <span className="text-left">
                <span className="block text-lg font-semibold">Your story</span>
                <span className="block text-[0.9375rem] text-mute">Post a JPG, PNG or WEBP photo</span>
              </span>
            </button>
          )}
          {current?.mine && (
            <button
              type="button"
              onClick={async () => {
                const target = current;
                setStories((prev) => prev.filter((x) => x.id !== target.id));
                try {
                  await deleteRemoteStory(target.id);
                  showToast("Your story was removed.");
                } catch {
                  showToast("Could not delete story from server.");
                }
              }}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[3px] border border-music/30 bg-white px-4 text-sm font-semibold text-music transition-colors hover:bg-music/5"
            >
              <TrashIcon size={16} weight="bold" />
              <span>Delete current post</span>
            </button>
          )}
          <div className="mt-4 hidden items-center justify-between md:flex">
            <p className="text-[0.9375rem] text-mute">Original quality photos, saved for 24 hours.</p>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => go(index - 1)}
                disabled={index === 0}
                aria-label="Previous story"
                className="grid size-11 place-items-center rounded-[3px] border border-line transition-colors hover:border-ink disabled:opacity-35"
              >
                <XIcon size={0} className="hidden" />
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                disabled={index >= stories.length - 1}
                aria-label="Next story"
                className="grid size-11 place-items-center rounded-[3px] border border-line transition-colors hover:border-ink disabled:opacity-35"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
      )}

      {user && !uploadsLocked && (
        <Compose
          open={composing}
          onClose={() => setComposing(false)}
          onPosted={handlePosted}
          contestLive={contestData?.phase === "live"}
          contestHashtag={contestData?.config.hashtag ?? "#COLOURS27FoodStory"}
        />
      )}
    </section>
  );
}
