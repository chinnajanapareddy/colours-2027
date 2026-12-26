import { CheckCircleIcon, DeviceMobileIcon, IdentificationCardIcon, PlusIcon, SignOutIcon, TrophyIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { trackAnalyticsEvent } from "@/lib/analytics";
import {
  getContestMe,
  getContestToken,
  registerContestParticipant,
  setContestSession,
  type ContestParticipantMe,
} from "@/lib/contest";

export function ContestAuthAndDashboard({
  contestLive,
  onOpenSubmit,
  onRegistered,
}: {
  contestLive: boolean;
  onOpenSubmit: () => void;
  onRegistered?: (participantCode: string) => void;
}) {
  const [token, setToken] = useState<string | null>(getContestToken);
  const [mobileInput, setMobileInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justRegistered, setJustRegistered] = useState<{
    returning: boolean;
    participantCode: string;
    mobile: string;
  } | null>(null);
  const [me, setMe] = useState<ContestParticipantMe | null>(null);

  const loadMe = useCallback(async () => {
    if (!getContestToken()) {
      setMe(null);
      return;
    }
    try {
      const data = await getContestMe();
      setMe(data);
    } catch {
      setContestSession(null);
      setToken(null);
      setMe(null);
    }
  }, []);

  useEffect(() => {
    void loadMe();
    const onAuthChange = () => {
      setToken(getContestToken());
      void loadMe();
    };
    window.addEventListener("colours-contest-auth-changed", onAuthChange);
    return () => window.removeEventListener("colours-contest-auth-changed", onAuthChange);
  }, [loadMe]);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    trackAnalyticsEvent("registration_click");
    try {
      const res = await registerContestParticipant(mobileInput);
      setToken(res.participantToken);
      setJustRegistered({
        returning: res.returning,
        participantCode: res.participant.participantCode,
        mobile: res.participant.mobile,
      });
      trackAnalyticsEvent("registration_success");
      onRegistered?.(res.participant.participantCode);
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register mobile number.");
    } finally {
      setBusy(false);
    }
  };

  if (!token || !me) {
    return (
      <section
        id="contest-register"
        className="rounded-2xl border border-[#101114]/15 bg-[#FFF7ED] p-5 text-[#101114] shadow-sm sm:p-7"
      >
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4FF3E] px-3 py-1 text-[11px] font-black tracking-wider text-[#101114] uppercase">
              <DeviceMobileIcon size={14} weight="bold" />
              Free Contest Registration · No OTP Needed
            </span>
            <h3 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
              JOIN THE COLOURS ’27 FOOD STORY CONTEST
            </h3>
            <p className="mt-2 text-sm text-[#5a5e69]">
              Register using your mobile number and get your unique participant ID. Your mobile number is kept private and never shown publicly.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-3 rounded-2xl border border-[#dcdfe5] bg-white p-4 shadow-xs">
            <label className="block text-xs font-bold tracking-wider text-[#5a5e69] uppercase">
              Mobile Number
              <div className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-[#dcdfe5] bg-[#f1f3f6]/50 focus-within:border-[#101114]">
                <span className="border-r border-[#dcdfe5] bg-[#f1f3f6] px-3 py-3 text-sm font-bold text-[#101114]">
                  +91
                </span>
                <input
                  type="tel"
                  required
                  value={mobileInput}
                  onChange={(e) => setMobileInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="Enter Your Mobile Number"
                  className="w-full bg-transparent px-3.5 py-3 text-sm font-semibold text-[#101114] outline-none"
                />
              </div>
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#101114] py-3 text-sm font-black tracking-wide text-white transition hover:bg-[#1c1e23] disabled:opacity-50"
            >
              {busy ? "Generating Participant ID..." : "REGISTER NOW"}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section
      id="contest-dashboard"
      className="space-y-4 rounded-2xl border border-[#dcdfe5] bg-white p-5 text-[#101114] shadow-sm sm:p-6"
    >
      {justRegistered && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="flex items-start gap-2.5">
            <CheckCircleIcon size={20} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-bold">
                {justRegistered.returning ? "Welcome back! Existing Participant ID retrieved." : "Registration successful!"}
              </p>
              <p className="text-xs">
                Mobile Number: <strong>{justRegistered.mobile}</strong> · Participant ID:{" "}
                <strong className="font-mono">{justRegistered.participantCode}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setJustRegistered(null)}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dcdfe5] pb-4">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#1848C6] text-white">
            <IdentificationCardIcon size={22} weight="fill" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#5a5e69] uppercase">
              Personal Contest Dashboard
            </p>
            <h3 className="font-mono text-xl font-black text-[#101114]">
              {me.participant.participantCode}
            </h3>
            <p className="text-xs text-[#5a5e69]">
              Registered Mobile: <strong>{me.participant.mobile}</strong> · Status:{" "}
              <span className="font-semibold text-emerald-700 uppercase">{me.participant.status}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {contestLive && (
            <button
              type="button"
              disabled={me.usedToday >= me.dailyLimit}
              onClick={onOpenSubmit}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FF3B81] px-4 text-xs font-black text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              <PlusIcon size={15} weight="bold" />
              <span>{me.usedToday >= me.dailyLimit ? "Daily Limit Reached" : "Submit Contest Story"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setContestSession(null);
              setToken(null);
              setMe(null);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#dcdfe5] px-3.5 text-xs font-semibold text-[#5a5e69] hover:bg-[#f1f3f6]"
          >
            <SignOutIcon size={15} />
            <span>Switch ID</span>
          </button>
        </div>
      </div>

      {/* Daily Activity & Performance */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-[#dcdfe5] bg-[#FFF7ED] p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[#5a5e69] uppercase">DAILY STORY LIMIT</div>
          <div className="mt-1 text-2xl font-black text-[#101114]">
            {me.usedToday} / {me.dailyLimit} USED
          </div>
          <div className="text-[11px] text-[#5a5e69]">{me.remainingToday} remaining today (IST)</div>
        </div>
        <div className="rounded-xl border border-[#dcdfe5] bg-[#f1f3f6]/60 p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[#5a5e69] uppercase">Valid Likes</div>
          <div className="mt-1 text-2xl font-black">{me.performance.totalLikes}</div>
        </div>
        <div className="rounded-xl border border-[#dcdfe5] bg-[#f1f3f6]/60 p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[#5a5e69] uppercase">Valid Unique Views</div>
          <div className="mt-1 text-2xl font-black">{me.performance.totalValidViews}</div>
        </div>
        <div className="rounded-xl border border-[#dcdfe5] bg-[#f1f3f6]/60 p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[#5a5e69] uppercase">Daily / Overall Rank</div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-black">
            <TrophyIcon size={18} weight="fill" className="text-[#F28C28]" />
            <span>
              {me.performance.dailyRank ? `#${me.performance.dailyRank}` : "—"} /{" "}
              {me.performance.overallRank ? `#${me.performance.overallRank}` : "—"}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-[#dcdfe5] bg-[#101114] p-3.5 text-white">
          <div className="text-[10px] font-bold tracking-wider text-[#D4FF3E] uppercase">Contest Score</div>
          <div className="mt-1 text-2xl font-black">{me.performance.overallScore} pts</div>
        </div>
      </div>

      {me.usedToday >= me.dailyLimit && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">
          You have reached today&apos;s submission limit. Come back tomorrow!
        </p>
      )}
    </section>
  );
}
