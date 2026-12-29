import {
  CalendarBlankIcon,
  CameraIcon,
  CloudArrowUpIcon,
  ConfettiIcon,
  FilmSlateIcon,
  ForkKnifeIcon,
  HeartIcon,
  MegaphoneIcon,
  MusicNotesIcon,
  PaletteIcon,
  PencilSimpleLineIcon,
  SneakerMoveIcon,
  SquaresFourIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { STRANDS } from "@/data/strands";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { navigate, useLocation } from "@/lib/router";

const SESSION_KEY = "colours27.diariesPopupDismissed";

const POPUP_CATEGORIES = [
  { label: "Behind the Scenes", Icon: FilmSlateIcon },
  { label: "Food & Stall Moments", Icon: ForkKnifeIcon },
  { label: "Cultural & Performances", Icon: MusicNotesIcon },
  { label: "Art & Creativity", Icon: PaletteIcon },
  { label: "Sports & Competitions", Icon: SneakerMoveIcon },
  { label: "Festival Preparations", Icon: ConfettiIcon },
  { label: "Your COLOURS Story", Icon: CameraIcon },
] as const;

export function DiariesPopup() {
  const { path } = useLocation();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (path === "/diaries") return;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === "1") return;
    } catch {
      /* ignore */
    }

    // Show after a short delay if ContestPopup isn't currently open (or once ContestPopup closes)
    const tryShow = () => {
      if (document.querySelector('[role="dialog"][aria-label*="Food Story Contest"]')) return false;
      setOpen(true);
      trackAnalyticsEvent("diary_popup_impression", path);
      return true;
    };

    const timer = window.setTimeout(() => {
      if (tryShow()) return;
      const poll = window.setInterval(() => {
        if (tryShow()) window.clearInterval(poll);
      }, 600);
      window.setTimeout(() => window.clearInterval(poll), 30_000);
    }, 900);

    return () => window.clearTimeout(timer);
  }, [path]);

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

  const goToDiaries = (focusRegister: boolean) => {
    trackAnalyticsEvent("diary_popup_click", path);
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
    setClosing(false);
    navigate("/diaries");
    if (focusRegister) {
      window.setTimeout(() => {
        document.getElementById("diaries-register")?.scrollIntoView({ behavior: "smooth" });
      }, 150);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="COLOURS Daily Diaries"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-md transition-opacity duration-200 sm:p-5 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        className={`relative flex w-full max-w-[940px] max-h-[94svh] flex-col overflow-y-auto rounded-[24px] bg-white text-[#101114] shadow-[0_24px_72px_rgba(16,17,20,0.28)] transition-all duration-200 ${
          closing ? "scale-95 opacity-0" : "animate-[contestPopupEnter_320ms_cubic-bezier(0.22,1,0.36,1)]"
        }`}
      >
        <div className="p-5 sm:p-7">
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
                  ADITYA UNIVERSITY YOUTH FESTIVAL
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Close Daily Diaries announcement"
              className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-[#dcdfe5] bg-white text-[#101114] transition hover:border-[#101114] hover:bg-[#f4f5f7]"
            >
              <XIcon size={18} weight="bold" />
            </button>
          </div>

          {/* Hero Section */}
          <div className="mt-4 grid gap-5 md:mt-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] md:items-center">
            <div>
              <h2 className="text-[2.35rem] font-black leading-[0.94] tracking-[-0.03em] text-[#101114] uppercase sm:text-[3rem]">
                <span className="block">COLOURS</span>
                <span className="mt-0.5 flex items-center gap-2.5">
                  <span>DAILY</span>
                  <span className="inline-flex items-center text-[#101114]" aria-hidden="true">
                    <CameraIcon size={34} weight="regular" className="sm:size-10" />
                  </span>
                </span>
                <span className="mt-0.5 block">DIARIES</span>
              </h2>
              <div className="mt-1.5 h-1 w-36 rounded-full bg-[#F9B503]" aria-hidden="true" />

              <p className="mt-3 max-w-[20rem] text-sm leading-snug font-medium text-[#1f2329] sm:text-base">
                The real story of COLOURS &rsquo;27 from everyone,{" "}
                <span className="inline-block rounded-[4px] bg-[#FFE135] px-1.5 py-0.5 font-extrabold text-[#101114]">
                  every day!
                </span>
              </p>
            </div>

            {/* Right Visual: Polaroid + 7 Vibrant Vertical Panels */}
            <div className="relative flex h-40 items-center gap-1.5 sm:h-48 md:h-[210px]">
              {/* Polaroid Overlay */}
              <div className="z-10 -mr-4 hidden w-36 shrink-0 -rotate-3 rounded-[8px] border border-[#e5e7eb] bg-white p-2 shadow-lg sm:block">
                <div className="mx-auto -mt-3.5 mb-1 h-3 w-12 bg-[#FFE135]/90" aria-hidden="true" />
                <div className="aspect-square overflow-hidden rounded-[4px] bg-[#101114]">
                  <img
                    src={STRANDS[6].photo}
                    alt="My COLOURS Day"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-1.5 flex items-center justify-center gap-1 text-center text-[11px] font-bold text-[#101114]">
                  <span>My COLOURS Day</span>
                  <HeartIcon size={11} weight="fill" className="text-[#c22770]" />
                </p>
              </div>

              {/* 7 Multicolor Panels */}
              <div className="flex h-full flex-1 gap-1.5">
                {STRANDS.map((strand, idx) => (
                  <div
                    key={strand.id}
                    className="relative flex-1 overflow-hidden rounded-[10px] transition-transform duration-500 hover:-translate-y-1 motion-reduce:transition-none"
                    style={{ backgroundColor: strand.hex, transitionDelay: `${idx * 30}ms` }}
                  >
                    <img
                      src={strand.photo}
                      alt={strand.alt}
                      loading="eager"
                      className="h-full w-full object-cover"
                      style={{ objectPosition: strand.focus }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7 Category Tiles */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {POPUP_CATEGORIES.map(({ label, Icon }) => (
              <div
                key={label}
                className="flex flex-col items-center justify-center rounded-[10px] bg-[#FDF1F5] px-2 py-2.5 text-center"
              >
                <Icon size={18} weight="bold" className="text-[#101114]" />
                <span className="mt-1 text-[10px] font-bold leading-tight text-[#101114]">{label}</span>
              </div>
            ))}
          </div>

          {/* Share & How It Works Strip */}
          <div className="mt-4 grid gap-4 border-t border-[#e5e7eb] pt-4 md:grid-cols-[0.95fr_1.45fr] md:items-center">
            <div className="flex items-center gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#FFF2C6] text-[#101114]">
                <MegaphoneIcon size={22} weight="bold" />
              </div>
              <p className="text-sm font-black leading-tight tracking-tight text-[#101114] uppercase sm:text-base">
                SHARE YOUR DAILY
                <br />
                COLOURS MOMENT!
              </p>
            </div>

            <div className="rounded-[12px] border border-[#e5e7eb] bg-[#FAFAFB] px-3 py-2.5">
              <span className="inline-block rounded-full bg-[#FFE135] px-2.5 py-0.5 text-[9px] font-black tracking-wider text-[#101114] uppercase">
                HOW IT WORKS?
              </span>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center text-[10px] font-semibold text-[#101114]">
                <div className="flex flex-col items-center gap-1">
                  <UserPlusIcon size={16} weight="bold" />
                  <span>Register (Anyone)</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <CloudArrowUpIcon size={16} weight="bold" />
                  <span>1 Photo/Video per Day</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <PencilSimpleLineIcon size={16} weight="bold" />
                  <span>Caption &amp; Category</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <SquaresFourIcon size={16} weight="bold" />
                  <span>Get Featured</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Daily Limit Pill + CTAs */}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FDF1F5] px-4 py-2.5 text-xs font-bold text-[#101114]">
              <CalendarBlankIcon size={16} weight="bold" className="text-[#c22770]" />
              <span>Daily Limit: 1 Submission per Person | Resets at 12:00 AM IST</span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => goToDiaries(false)}
                className="inline-flex h-11 items-center justify-center rounded-full border-[1.5px] border-[#101114] bg-white px-5 text-xs font-extrabold tracking-wider text-[#101114] uppercase transition hover:bg-[#f4f5f7]"
              >
                EXPLORE DIARIES
              </button>
              <button
                type="button"
                onClick={() => goToDiaries(true)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#101114] px-6 text-xs font-extrabold tracking-wider text-white uppercase transition hover:bg-[#272a30]"
              >
                <UploadSimpleIcon size={16} weight="bold" />
                <span>JOIN DAILY DIARIES &rarr;</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
