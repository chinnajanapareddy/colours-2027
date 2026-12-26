import {
  CameraIcon,
  IdentificationCardIcon,
  MegaphoneIcon,
  PlayCircleIcon,
  TrophyIcon,
  UserPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="COLOURS ’27 Food Story Contest"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md transition-opacity duration-200 sm:p-5 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        className={`relative flex w-full max-w-[820px] max-h-[94svh] flex-col overflow-y-auto rounded-[22px] border border-[#D4A853]/60 bg-[#F7EFE2] shadow-[0_32px_90px_rgba(0,0,0,0.78)] transition-all duration-200 ${
          closing ? "scale-95 opacity-0" : "animate-[contestPopupEnter_340ms_cubic-bezier(0.22,1,0.36,1)]"
        }`}
      >
        {/* UPPER LUXURY HERO SECTION */}
        <div className="relative overflow-hidden bg-[#1D110D] text-[#FAF3E8]">
          {/* Editorial multi-food photography */}
          <img
            src="/img/contest-feast.jpg"
            alt="COLOURS ’27 festival food spread with noodles, burger, fries, waffles, cheesecake, and milkshake"
            className="absolute inset-0 h-full w-full object-cover object-[72%_center] opacity-90 sm:object-right"
          />
          {/* Deep espresso & burgundy left/bottom vignette for editorial readability */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#190D0A] via-[#190D0A]/80 to-transparent sm:via-[#190D0A]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#190D0A]/85 via-transparent to-[#190D0A]/45" />

          {/* Upper Branding + Close Button */}
          <div className="relative z-10 flex items-start justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-6">
            <div className="flex items-center gap-3">
              {/* 7-strand COLOURS mark */}
              <span className="grid h-7 w-7 shrink-0 grid-cols-7 overflow-hidden rounded-[3px] shadow-sm" aria-hidden="true">
                <span className="bg-dance" />
                <span className="bg-food" />
                <span className="bg-art" />
                <span className="bg-music" />
                <span className="bg-sport" />
                <span className="bg-stage" />
                <span className="bg-fiesta" />
              </span>
              <div>
                <p className="font-['Playfair_Display',Georgia,serif] text-base font-semibold tracking-wide text-[#FAF3E8] sm:text-lg">
                  COLOURS &rsquo;27
                </p>
                <p className="text-[9px] font-semibold tracking-[0.2em] text-[#E6D5BE]/85 uppercase sm:text-[10px]">
                  ADITYA UNIVERSITY FOOD FESTIVAL
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Close contest announcement"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FAF3E8] text-[#3B0D18] shadow-md transition hover:scale-105 hover:bg-white"
            >
              <XIcon size={17} weight="bold" />
            </button>
          </div>

          {/* Hero Main Composition */}
          <div className="relative z-10 flex flex-col justify-between gap-5 px-5 pb-9 pt-4 sm:flex-row sm:items-end sm:px-8 sm:pb-12 sm:pt-5">
            {/* Left Editorial Headline & Copy */}
            <div className="max-w-xs sm:max-w-sm">
              <h2 className="font-['Playfair_Display',Georgia,serif] text-4xl leading-[0.95] font-semibold italic tracking-tight text-[#F6ECDC] drop-shadow-sm sm:text-[52px]">
                <span className="block">FOOD</span>
                <span className="mt-0.5 flex items-center gap-2.5">
                  <span>STORY</span>
                  <span className="inline-flex items-center text-[#E0B76B]" aria-hidden="true">
                    <CameraIcon size={30} weight="regular" className="sm:h-9 sm:w-9" />
                  </span>
                </span>
                <span className="mt-0.5 block">CONTEST</span>
              </h2>

              {/* Champagne-gold brush flourish */}
              <svg
                viewBox="0 0 220 14"
                className="mt-2.5 h-3 w-44 text-[#D4A853] animate-[goldShimmer_4s_ease-in-out_infinite]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 9C44 2 88 12 132 5C168 0 194 7 218 4"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>

              <p className="mt-3 font-['Playfair_Display',Georgia,serif] text-sm leading-snug italic text-[#F4E9D8]/95 sm:text-base">
                Celebrate the flavours.
                <br />
                Capture the moments.
                <br />
                Share your story.
              </p>
            </div>

            {/* Right Deep Burgundy Brush Date Banner */}
            <div className="self-start sm:self-start sm:pt-2">
              <div className="-rotate-3 rounded-full border border-[#D4A853]/65 bg-gradient-to-r from-[#4C0E1E]/95 via-[#68162C]/95 to-[#4C0E1E]/95 px-6 py-2.5 text-center shadow-lg">
                <p className="text-[10px] font-semibold tracking-[0.26em] text-[#E6C57D] uppercase">
                  JANUARY
                </p>
                <p className="font-['Playfair_Display',Georgia,serif] text-lg font-semibold tracking-wide text-[#FAF3E8] sm:text-xl">
                  07 &mdash; 09, 2027
                </p>
              </div>
            </div>
          </div>

          {/* Torn-Paper Edge Transition into Warm Ivory */}
          <svg
            viewBox="0 0 1200 42"
            preserveAspectRatio="none"
            className="relative z-10 -mb-px block h-6 w-full sm:h-8"
            aria-hidden="true"
          >
            <path
              d="M0,22 L28,14 L56,24 L92,11 L130,22 L166,13 L205,25 L248,14 L288,22 L332,12 L374,23 L416,11 L458,21 L502,13 L548,24 L592,10 L638,22 L682,12 L726,23 L774,11 L818,24 L864,13 L910,22 L956,12 L1002,24 L1048,14 L1094,23 L1140,12 L1176,21 L1200,15 L1200,42 L0,42 Z"
              fill="#F7EFE2"
            />
          </svg>
        </div>

        {/* LOWER WARM IVORY SECTION */}
        <div className="space-y-5 bg-[#F7EFE2] px-5 pb-6 pt-3 text-[#3D101B] sm:px-8 sm:pb-7 sm:pt-4">
          <div className="grid gap-4 md:grid-cols-[1fr_auto_1.3fr] md:items-center md:gap-6">
            {/* Left Dynamic State Announcement */}
            <div className="flex items-center gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#D4A853]/45 bg-[#EFE2CE] text-[#5B1325]">
                {isRegistered ? (
                  <IdentificationCardIcon size={25} weight="duotone" />
                ) : isEnded ? (
                  <TrophyIcon size={25} weight="duotone" />
                ) : (
                  <MegaphoneIcon size={25} weight="duotone" />
                )}
              </div>
              <div>
                {isRegistered ? (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.16em] text-[#5B1325] uppercase">
                      YOU&rsquo;RE REGISTERED!
                    </p>
                    <p className="font-mono text-lg font-extrabold text-[#2B0A12] sm:text-xl">
                      {participantCode}
                    </p>
                  </>
                ) : isLive ? (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.16em] text-[#861F35] uppercase">
                      THE FOOD STORY
                    </p>
                    <p className="font-['Playfair_Display',Georgia,serif] text-lg font-bold italic text-[#3D101B] sm:text-xl">
                      CONTEST IS LIVE!
                    </p>
                  </>
                ) : isEnded ? (
                  <>
                    <p className="text-[11px] font-bold tracking-[0.16em] text-[#5B1325] uppercase">
                      CONTEST CONCLUDED
                    </p>
                    <p className="font-['Playfair_Display',Georgia,serif] text-lg font-bold italic text-[#3D101B] sm:text-xl">
                      WINNERS ANNOUNCED!
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-bold tracking-[0.16em] text-[#5B1325] uppercase">
                      REGISTRATION
                    </p>
                    <p className="font-['Playfair_Display',Georgia,serif] text-lg font-bold italic text-[#3D101B] sm:text-xl">
                      IS NOW OPEN!
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Subtle champagne-gold vertical divider */}
            <div className="hidden h-14 w-px bg-[#D4A853]/50 md:block" aria-hidden="true" />

            {/* Right Live Countdown (hidden after contest ends) */}
            {isEnded ? (
              <div className="rounded-xl border border-[#D4A853]/45 bg-[#EFE2CE] px-4 py-3 text-center">
                <p className="text-[10px] font-bold tracking-[0.18em] text-[#5B1325] uppercase">
                  Approved Winners Published
                </p>
                <p className="mt-1 text-sm font-semibold text-[#3D101B]">
                  {publishedWinners.length > 0
                    ? `Top ${publishedWinners.length} winning food stories are live!`
                    : "Final contest rankings are now available."}
                </p>
              </div>
            ) : (
              <div>
                <p className="mb-2 text-center text-[10px] font-bold tracking-[0.22em] text-[#5B1325] uppercase">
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
                      className="rounded-xl border border-[#D4A853]/40 bg-[#EFE2CE] py-2 shadow-2xs"
                    >
                      <div className="font-['Playfair_Display',Georgia,serif] text-xl font-bold tabular-nums text-[#3D101B] sm:text-2xl">
                        {String(u.val).padStart(2, "0")}
                      </div>
                      <div className="text-[9px] font-semibold tracking-wider text-[#6D3B46] uppercase">
                        {u.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => goToContest(primaryAction)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#561224] px-6 text-xs font-bold tracking-[0.08em] text-[#FAF3E8] uppercase shadow-md transition hover:bg-[#6E1830] active:scale-[0.99]"
            >
              <UserPlusIcon size={17} weight="bold" />
              <span>{primaryLabel} &rarr;</span>
            </button>
            <button
              type="button"
              onClick={() => goToContest("explore")}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-[#561224] bg-[#FAF3E8] px-6 text-xs font-bold tracking-[0.08em] text-[#4C1020] uppercase transition hover:bg-[#EFE2CE] active:scale-[0.99]"
            >
              <PlayCircleIcon size={17} weight="bold" />
              <span>EXPLORE STORIES</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
