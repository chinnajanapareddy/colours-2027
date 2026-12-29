import {
  CalendarBlankIcon,
  CameraIcon,
  IdentificationCardIcon,
  MegaphoneIcon,
  PlayCircleIcon,
  TrophyIcon,
  UserPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { STRANDS } from "@/data/strands";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { getContestToken, getStoredParticipantCode } from "@/lib/contest";
import { navigate, useLocation } from "@/lib/router";
import { fetchPublicContest, type PhotoContestData } from "@/lib/stories";

const SESSION_KEY = "colours27.foodContestPopupDismissed";

export function useCountdown(targetIso: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const targetMs = targetIso ? new Date(targetIso).getTime() : 0;
  const diff = Math.max(0, targetMs - now);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return { diff, days, hours, minutes, seconds };
}

export function ContestPopup() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [contest, setContest] = useState<PhotoContestData | null>(null);
  const [participantCode, setParticipantCode] = useState<string | null>(getStoredParticipantCode);

  useEffect(() => {
    const onAuth = () => setParticipantCode(getContestToken() ? getStoredParticipantCode() : null);
    window.addEventListener("colours-contest-auth-changed", onAuth);
    return () => window.removeEventListener("colours-contest-auth-changed", onAuth);
  }, []);

  useEffect(() => {
    if (path === "/stories") return;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    } catch {
      /* ignore storage errors */
    }
    let cancelled = false;
    fetchPublicContest()
      .then((data) => {
        if (cancelled) return;
        if (!data.config.active || data.phase === "disabled") return;
        if (data.phase === "ended" && data.todaysWinners.length === 0 && data.pastWinners.length === 0) {
          return;
        }
        setContest(data);
        setOpen(true);
        trackAnalyticsEvent("popup_impression");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [path]);

  const targetIso =
    contest?.phase === "upcoming" ? contest.config.startsAt : contest?.config.endsAt;
  const { days, hours, minutes, seconds } = useCountdown(targetIso);

  const dismiss = () => {
    setClosing(true);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 180);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const goToContest = (action: "register" | "participate" | "explore" | "dashboard") => {
    trackAnalyticsEvent("popup_click");
    if (action === "explore" || action === "participate") {
      trackAnalyticsEvent("lets_see_click");
    }
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
    setClosing(false);
    navigate("/stories");
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("colours-focus-contest", { detail: { action } }));
    }, 140);
  };

  if (!open || !contest) return null;

  const isLive = contest.phase === "live";
  const isEnded = contest.phase === "ended";
  const isRegistered = Boolean(participantCode);

  const primaryAction: "register" | "participate" | "dashboard" | "explore" = isEnded
    ? "explore"
    : isLive
      ? isRegistered
        ? "participate"
        : "register"
      : isRegistered
        ? "dashboard"
        : "register";

  const primaryLabel = isEnded
    ? "VIEW FINAL RESULTS"
    : isLive
      ? isRegistered
        ? "LET'S PARTICIPATE"
        : "REGISTER FOR THE CONTEST"
      : isRegistered
        ? "OPEN MY DASHBOARD"
        : "REGISTER FOR THE CONTEST";

  const publishedWinners = contest.todaysWinners.length > 0 ? contest.todaysWinners : contest.pastWinners;
  const leadStrand = STRANDS[0];
  const stripStrands = STRANDS.slice(1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="COLOURS ’27 Food Story Contest"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-md transition-opacity duration-200 sm:p-5 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        className={`relative flex w-full max-w-[920px] max-h-[94svh] flex-col overflow-y-auto rounded-[24px] bg-white text-[#101114] shadow-[0_24px_72px_rgba(16,17,20,0.28)] transition-all duration-200 ${
          closing ? "scale-95 opacity-0" : "animate-[contestPopupEnter_320ms_cubic-bezier(0.22,1,0.36,1)]"
        }`}
      >
        <div className="p-5 sm:p-7 md:p-8">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="grid size-9 shrink-0 grid-cols-7 overflow-hidden rounded-[6px] shadow-2xs"
                aria-hidden="true"
              >
                <span className="bg-dance" />
                <span className="bg-food" />
                <span className="bg-art" />
                <span className="bg-music" />
                <span className="bg-sport" />
                <span className="bg-stage" />
                <span className="bg-fiesta" />
              </span>
              <div>
                <p className="text-lg font-extrabold leading-none tracking-[-0.02em] text-[#101114] sm:text-xl">
                  COLOURS &rsquo;27
                </p>
                <p className="mt-1 text-[10px] font-bold tracking-[0.18em] text-[#5a5e69] uppercase sm:text-[11px]">
                  ADITYA UNIVERSITY FOOD FESTIVAL
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Close contest announcement"
              className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-[#dcdfe5] bg-white text-[#101114] transition hover:border-[#101114] hover:bg-[#f4f5f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101114]"
            >
              <XIcon size={18} weight="bold" />
            </button>
          </div>

          {/* Main Hero Section: 2 columns on desktop, stacked on mobile */}
          <div className="mt-5 grid gap-6 md:mt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] md:items-center">
            {/* Left Column: Bold Heading, Copy & Date Badge */}
            <div>
              <h2 className="text-[2.65rem] font-black leading-[0.94] tracking-[-0.03em] text-[#101114] uppercase sm:text-[3.35rem]">
                <span className="block">FOOD</span>
                <span className="mt-0.5 flex items-center gap-2.5">
                  <span>STORY</span>
                  <span className="relative inline-flex items-center text-[#101114]" aria-hidden="true">
                    <CameraIcon size={38} weight="regular" className="sm:size-11" />
                    <svg
                      viewBox="0 0 22 22"
                      className="-mt-6 -ml-1 size-5 text-[#101114]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    >
                      <path d="M3 10L9 4M11 13L19 9M13 18L20 17" />
                    </svg>
                  </span>
                </span>
                <span className="mt-0.5 block">CONTEST</span>
              </h2>

              <p className="mt-4 max-w-[21rem] text-base leading-snug font-medium text-[#1f2329] sm:text-[17px]">
                Capture the flavours, share your food story, and win{" "}
                <span className="inline-block rounded-[4px] bg-[#FFE135] px-1.5 py-0.5 font-extrabold text-[#101114]">
                  exciting gifts!
                </span>
              </p>

              {/* Tilted Date Badge */}
              <div className="mt-5 inline-flex -rotate-2 items-center gap-2.5 rounded-[12px] border-[1.5px] border-[#101114] bg-white px-4 py-2 shadow-[4px_4px_0_#F9B503]">
                <CalendarBlankIcon size={22} weight="bold" className="shrink-0 text-[#101114]" />
                <div className="leading-tight">
                  <p className="text-[10px] font-bold tracking-[0.14em] text-[#5a5e69] uppercase">JANUARY</p>
                  <p className="text-sm font-black tracking-tight text-[#101114] sm:text-base">
                    07 &ndash; 09, 2027
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Vibrant Vertical Festival Strand Panels */}
            <div
              className="flex h-44 gap-1.5 sm:h-56 md:h-[268px]"
              aria-label="COLOURS ’27 festival strands"
            >
              {/* Wide Lead Pink Panel (Dance) */}
              <div
                className="relative flex-[2.4] overflow-hidden rounded-[12px] transition-transform duration-500 motion-reduce:transition-none"
                style={{ backgroundColor: leadStrand.hex }}
              >
                <img
                  src={leadStrand.photo}
                  alt={leadStrand.alt}
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                  style={{ objectPosition: leadStrand.focus }}
                />
              </div>

              {/* 6 Vertical Strand Strips (Food, Art, Music, Sport, Stage, Fiesta) */}
              {stripStrands.map((strand, idx) => (
                <div
                  key={strand.id}
                  className="relative flex-1 overflow-hidden rounded-[10px] transition-transform duration-500 hover:-translate-y-1 motion-reduce:transition-none"
                  style={{
                    backgroundColor: strand.hex,
                    transitionDelay: `${idx * 35}ms`,
                  }}
                >
                  <img
                    src={strand.photo}
                    alt={strand.alt}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover"
                    style={{ objectPosition: strand.focus }}
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
                    style={{
                      background: `linear-gradient(to top, ${strand.hex} 35%, transparent 100%)`,
                    }}
                  />
                  <span
                    className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center text-[11px] font-extrabold tracking-wide select-none sm:text-xs"
                    style={{
                      color: strand.on,
                      writingMode: "vertical-rl",
                      transform: "rotate(180deg)",
                    }}
                  >
                    {strand.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Horizontal Divider */}
          <div className="my-5 border-t border-[#e5e7eb] sm:my-6" />

          {/* Registration & Countdown Section */}
          <div className="grid gap-5 md:grid-cols-[1fr_auto_1.25fr] md:items-center md:gap-6">
            {/* Left Dynamic State Announcement */}
            <div className="flex items-center gap-3.5">
              <div className="relative grid size-12 shrink-0 place-items-center rounded-[14px] bg-[#FFF2C6] text-[#101114]">
                {isRegistered ? (
                  <IdentificationCardIcon size={24} weight="bold" />
                ) : isEnded ? (
                  <TrophyIcon size={24} weight="bold" />
                ) : (
                  <MegaphoneIcon size={24} weight="bold" />
                )}
              </div>
              <div>
                {isRegistered ? (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.14em] text-[#5a5e69] uppercase">
                      YOU&rsquo;RE REGISTERED!
                    </p>
                    <p className="font-mono text-lg font-black text-[#101114] sm:text-xl">
                      {participantCode}
                    </p>
                  </>
                ) : isLive ? (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.14em] text-[#d7281e] uppercase">
                      THE FOOD STORY
                    </p>
                    <p className="text-xl font-black tracking-tight text-[#101114]">
                      CONTEST IS LIVE!
                    </p>
                  </>
                ) : isEnded ? (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.14em] text-[#5a5e69] uppercase">
                      CONTEST CONCLUDED
                    </p>
                    <p className="text-xl font-black tracking-tight text-[#101114]">
                      WINNERS ANNOUNCED!
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.14em] text-[#5a5e69] uppercase">
                      REGISTRATION
                    </p>
                    <p className="text-xl font-black tracking-tight text-[#101114]">
                      IS NOW OPEN!
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="hidden h-12 w-px bg-[#e5e7eb] md:block" aria-hidden="true" />

            {/* Right Live Countdown */}
            {isEnded ? (
              <div className="rounded-[12px] bg-[#F3F4F6] px-4 py-3 text-center">
                <p className="text-[10px] font-bold tracking-[0.18em] text-[#5a5e69] uppercase">
                  Approved Winners Published
                </p>
                <p className="mt-1 text-sm font-bold text-[#101114]">
                  {publishedWinners.length > 0
                    ? `Top ${publishedWinners.length} winning food stories are live!`
                    : "Final contest rankings are now available."}
                </p>
              </div>
            ) : (
              <div>
                <p className="mb-2 text-center text-[10px] font-bold tracking-[0.2em] text-[#101114] uppercase">
                  {isLive ? "CONTEST ENDS IN" : "CONTEST STARTS IN"}
                </p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: "DAYS", val: days },
                    { label: "HOURS", val: hours },
                    { label: "MINUTES", val: minutes },
                    { label: "SECONDS", val: seconds },
                  ].map((u) => (
                    <div
                      key={u.label}
                      className="rounded-[12px] bg-[#F3F4F6] py-2.5 transition-colors"
                    >
                      <div className="text-xl font-black tabular-nums text-[#101114] sm:text-2xl">
                        {String(u.val).padStart(2, "0")}
                      </div>
                      <div className="text-[9px] font-bold tracking-wider text-[#5a5e69] uppercase">
                        {u.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => goToContest(primaryAction)}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#101114] px-6 text-xs font-extrabold tracking-[0.06em] text-white uppercase transition hover:bg-[#272a30] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101114]"
            >
              <UserPlusIcon size={17} weight="bold" />
              <span>{primaryLabel} &rarr;</span>
            </button>
            <button
              type="button"
              onClick={() => goToContest("explore")}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#101114] bg-white px-6 text-xs font-extrabold tracking-[0.06em] text-[#101114] uppercase transition hover:bg-[#f4f5f7] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101114]"
            >
              <PlayCircleIcon size={18} weight="bold" />
              <span>EXPLORE STORIES</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
