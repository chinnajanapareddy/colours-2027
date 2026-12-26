import { SparkleIcon, TrophyIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { fetchPublicContest, type PhotoContestData } from "@/lib/stories";
import { navigate, useLocation } from "@/lib/router";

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
        if (!data.config.active || data.phase === "disabled" || data.phase === "ended") return;
        setContest(data);
        setOpen(true);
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

  const handleExplore = () => {
    dismiss();
    navigate("/stories");
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("colours-focus-contest"));
    }, 120);
  };

  if (!open || !contest) return null;

  const isLive = contest.phase === "live";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="COLOURS ’27 Food Story Contest"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm animate-[fadeIn_220ms_ease-out]"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative flex w-full max-w-md min-h-[380px] max-h-[90svh] flex-col justify-between overflow-y-auto rounded-3xl border border-white/20 bg-[#120d16] text-white shadow-2xl sm:aspect-square">
        {/* Background festival food photography + Gen-Z gradient overlay */}
        <img
          src="/img/biryani.jpg"
          alt="COLOURS 2027 Food Festival"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#120d16] via-[#120d16]/75 to-[#861F35]/55" />

        {/* Close button */}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close contest announcement"
          className="absolute right-3.5 top-3.5 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white/90 backdrop-blur-md transition hover:bg-black/75"
        >
          <XIcon size={18} weight="bold" />
        </button>

        {/* Top badge */}
        <div className="relative z-10 p-5 sm:p-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF3B81] to-[#F28C28] px-3 py-1 text-[11px] font-extrabold tracking-wider text-white uppercase shadow-md">
            <SparkleIcon size={13} weight="fill" />
            {isLive ? "Live Now · Win Daily Gifts" : "Food Story Contest"}
          </span>
          <h2 className="mt-3 text-2xl font-black leading-tight tracking-tight sm:text-3xl">
            {contest.config.title}
          </h2>
          <p className="mt-1.5 text-xs text-white/85 sm:text-sm">
            Snap your favourite stall dish, tag <span className="font-bold text-[#D4FF3E]">{contest.config.hashtag}</span>, climb the live leaderboard &amp; win daily prizes!
          </p>
        </div>

        {/* Bottom Countdown + CTAs */}
        <div className="relative z-10 space-y-3.5 p-5 sm:p-6">
          <div className="rounded-2xl border border-white/15 bg-black/55 p-3 backdrop-blur-md">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-widest text-[#D4FF3E] uppercase">
              <span className="inline-flex items-center gap-1">
                <TrophyIcon size={13} weight="fill" />
                {isLive ? "Contest Ends In" : "Contest Starts In"}
              </span>
              <span>{contest.windowLabel}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: "Days", val: days },
                { label: "Hours", val: hours },
                { label: "Mins", val: minutes },
                { label: "Secs", val: seconds },
              ].map((u) => (
                <div key={u.label} className="rounded-xl bg-white/10 py-1.5">
                  <div className="text-lg font-black tabular-nums sm:text-xl">
                    {String(u.val).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] font-semibold tracking-wider text-white/70 uppercase">
                    {u.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExplore}
              className="flex-1 rounded-2xl bg-gradient-to-r from-[#D4FF3E] to-[#9AF024] py-3 text-sm font-black tracking-wide text-[#120d16] shadow-lg transition hover:brightness-105 active:scale-[0.98]"
            >
              LET&apos;S SEE →
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="rounded-2xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-bold text-white/90 backdrop-blur-sm transition hover:bg-white/20"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
