import { SparkleIcon, TrophyIcon, XIcon } from "@phosphor-icons/react";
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
      /* ignore */
    }
    let cancelled = false;
    fetchPublicContest()
      .then((data) => {
        if (cancelled) return;
        if (!data.config.active || data.phase === "disabled" || data.phase === "ended") return;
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
    setOpen(false);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const goToContest = (action: "register" | "participate" | "explore") => {
    trackAnalyticsEvent("popup_click");
    if (action === "explore" || action === "participate") {
      trackAnalyticsEvent("lets_see_click");
    }
    dismiss();
    navigate("/stories");
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("colours-focus-contest", { detail: { action } }));
    }, 120);
  };

  if (!open || !contest) return null;

  const isLive = contest.phase === "live";
  const isRegistered = Boolean(participantCode);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="COLOURS ’27 Food Story Contest"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101114]/65 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative flex w-full max-w-md max-h-[92svh] flex-col overflow-y-auto rounded-3xl border border-[#101114]/15 bg-[#FFF7ED] text-[#101114] shadow-2xl">
        {/* Vibrant Gen-Z Poster Header (all food categories, no biryani-only image) */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#1848C6] via-[#FF3B81] to-[#F28C28] p-5 text-white">
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close contest announcement"
            className="absolute right-3.5 top-3.5 grid h-9 w-9 place-items-center rounded-full bg-[#101114]/45 text-white transition hover:bg-[#101114]/75"
          >
            <XIcon size={18} weight="bold" />
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4FF3E] px-3 py-1 text-[10px] font-black tracking-widest text-[#101114] uppercase">
            <SparkleIcon size={12} weight="fill" />
            COLOURS ’27 · JANUARY 7–9, 2027
          </span>

          <h2 className="mt-3 text-2xl leading-none font-black tracking-tight sm:text-3xl">
            FOOD STORY CONTEST
          </h2>
          <p className="mt-1.5 text-xs font-extrabold tracking-wide text-white/95 uppercase">
            SHOW YOUR FOOD. SHARE YOUR STORY. WIN EXCITING GIFTS.
          </p>

          {/* Multi-category food collage strip */}
          <div className="mt-4 grid grid-cols-4 gap-1.5 text-center text-[10px] font-extrabold">
            <div className="rounded-xl bg-white/20 px-1.5 py-2 backdrop-blur-xs">
              <div className="text-base leading-none">🌮</div>
              <div className="mt-1 truncate">Street Food</div>
            </div>
            <div className="rounded-xl bg-white/20 px-1.5 py-2 backdrop-blur-xs">
              <div className="text-base leading-none">🍛</div>
              <div className="mt-1 truncate">Main Course</div>
            </div>
            <div className="rounded-xl bg-white/20 px-1.5 py-2 backdrop-blur-xs">
              <div className="text-base leading-none">🧇</div>
              <div className="mt-1 truncate">Desserts</div>
            </div>
            <div className="rounded-xl bg-white/20 px-1.5 py-2 backdrop-blur-xs">
              <div className="text-base leading-none">🥤</div>
              <div className="mt-1 truncate">Beverages</div>
            </div>
          </div>
        </div>

        {/* Dynamic State Body */}
        <div className="space-y-4 p-5">
          {isRegistered ? (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-center">
              <p className="text-[11px] font-black tracking-widest text-emerald-700 uppercase">
                YOU&apos;RE REGISTERED!
              </p>
              <p className="mt-1 font-mono text-xl font-black text-[#101114]">{participantCode}</p>
              <p className="mt-0.5 text-xs text-emerald-900">
                {isLive ? "The contest is LIVE — upload up to 3 food stories today!" : "Save your Participant ID for Jan 7–9, 2027!"}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#101114]/10 bg-white p-3.5">
              <p className="text-xs font-black tracking-wider text-[#FF3B81] uppercase">
                {isLive ? "THE FOOD STORY CONTEST IS LIVE!" : "REGISTER NOW"}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#101114]">
                {isLive ? "Share your favourite festival food story!" : "Get your Participant ID and get ready!"}
              </p>
            </div>
          )}

          {/* Live Countdown */}
          <div className="rounded-2xl border border-[#101114]/10 bg-white p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold tracking-wider text-[#5a5e69] uppercase">
              <span className="inline-flex items-center gap-1 text-[#1848C6]">
                <TrophyIcon size={13} weight="fill" />
                {isLive ? "Contest Ends In" : "Contest Starts In"}
              </span>
              <span>IST · Jan 7–9</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: "Days", val: days },
                { label: "Hours", val: hours },
                { label: "Mins", val: minutes },
                { label: "Secs", val: seconds },
              ].map((u) => (
                <div key={u.label} className="rounded-xl bg-[#FFF7ED] py-2">
                  <div className="text-lg font-black tabular-nums text-[#101114] sm:text-xl">
                    {String(u.val).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] font-bold tracking-wider text-[#5a5e69] uppercase">
                    {u.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isRegistered ? (
              <button
                type="button"
                onClick={() => goToContest("register")}
                className="h-11 flex-1 rounded-xl bg-[#101114] px-4 text-xs font-black tracking-wide text-[#D4FF3E] transition hover:bg-[#1c1e23]"
              >
                REGISTER NOW
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goToContest("participate")}
                className="h-11 flex-1 rounded-xl bg-[#FF3B81] px-4 text-xs font-black tracking-wide text-white transition hover:brightness-105"
              >
                LET&apos;S PARTICIPATE
              </button>
            )}
            <button
              type="button"
              onClick={() => goToContest("explore")}
              className="h-11 rounded-xl border border-[#101114]/20 bg-white px-4 text-xs font-bold text-[#101114] transition hover:bg-[#f1f3f6]"
            >
              EXPLORE STORIES
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
