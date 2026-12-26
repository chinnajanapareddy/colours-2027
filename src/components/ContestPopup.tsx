import { TrophyIcon, XIcon } from "@phosphor-icons/react";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative flex w-full max-w-md min-h-[380px] max-h-[90svh] flex-col justify-between overflow-y-auto rounded-[4px] border border-line bg-white text-ink shadow-2xl sm:aspect-square">
        {/* COLOURS 7-strand top strip */}
        <div className="grid h-1.5 w-full shrink-0 grid-cols-7" aria-hidden="true">
          <span className="bg-dance" />
          <span className="bg-food" />
          <span className="bg-art" />
          <span className="bg-music" />
          <span className="bg-sport" />
          <span className="bg-stage" />
          <span className="bg-fiesta" />
        </div>

        {/* Food photography header */}
        <div className="relative h-32 w-full shrink-0 overflow-hidden bg-mist sm:h-36">
          <img
            src="/img/biryani.jpg"
            alt="COLOURS 2027 Food Festival"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent" />
          <span className="absolute left-4 bottom-3 inline-flex items-center gap-1.5 rounded-[3px] bg-food px-2.5 py-1 text-[11px] font-bold tracking-wider text-ink uppercase">
            <TrophyIcon size={13} weight="fill" />
            {isLive ? "Live Now · Daily Gifts" : "Food Story Contest"}
          </span>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close contest announcement"
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-[3px] bg-white/95 text-ink shadow-sm transition hover:bg-white"
          >
            <XIcon size={18} weight="bold" />
          </button>
        </div>

        {/* Content & Countdown */}
        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-mute uppercase">
              COLOURS ’27 · Jan 7–9, 2027
            </p>
            <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-[-0.02em] font-stretch-110% text-ink">
              {contest.config.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-mute sm:text-sm">
              Share your favourite stall dish with{" "}
              <span className="font-semibold text-ink">{contest.config.hashtag}</span>, climb the live leaderboard &amp; win daily prizes.
            </p>
          </div>

          <div className="rounded-[3px] border border-line bg-mist p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-semibold tracking-wider text-mute uppercase">
              <span>{isLive ? "Contest Ends In" : "Contest Starts In"}</span>
              <span>{contest.windowLabel}</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: "Days", val: days },
                { label: "Hours", val: hours },
                { label: "Mins", val: minutes },
                { label: "Secs", val: seconds },
              ].map((u) => (
                <div key={u.label} className="rounded-[3px] border border-line bg-white py-1.5">
                  <div className="text-lg font-bold tabular-nums text-ink sm:text-xl">
                    {String(u.val).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] font-semibold tracking-wider text-mute uppercase">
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
              className="h-11 flex-1 rounded-[3px] bg-ink px-4 text-sm font-semibold text-white transition hover:bg-soot"
            >
              LET&apos;S SEE →
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="h-11 rounded-[3px] border border-line bg-white px-4 text-xs font-semibold text-ink transition hover:bg-mist"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
