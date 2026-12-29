import {
  CalendarBlankIcon,
  CameraIcon,
  ForkKnifeIcon,
  HouseIcon,
  ListIcon,
  MapTrifoldIcon,
  SquaresFourIcon,
  UserCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import adityaLogo from "@/assets/aditya-logo.png";
import { useApp } from "@/lib/appContext";
import { Link, useLocation } from "@/lib/router";
import { fetchPublicContest, type ContestPhase } from "@/lib/stories";
import { cn } from "@/utils/cn";
import { Wordmark } from "./Glyph";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/events", label: "Events" },
  { to: "/food", label: "Food" },
  { to: "/offers", label: "Offers" },
  { to: "/games", label: "Games" },
  { to: "/stories", label: "Stories" },
  { to: "/diaries", label: "Diaries" },
  { to: "/map", label: "Map" },
  { to: "/ask", label: "Ask" },
];

export function Nav() {
  const { path } = useLocation();
  const { user, draftItems } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [contestPhase, setContestPhase] = useState<ContestPhase>("upcoming");

  useEffect(() => {
    fetchPublicContest()
      .then((d) => setContestPhase(d.phase))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const onOpen = () => setMenuOpen(true);
    window.addEventListener("colours-open-menu", onOpen);
    return () => window.removeEventListener("colours-open-menu", onOpen);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-4 md:px-8">
          <Link to="/" aria-label="COLOURS ’27 Home" className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <img src={adityaLogo} alt="Aditya University" className="h-4 w-auto shrink-0 object-contain min-[360px]:h-5 sm:h-8" />
            <span className="h-3.5 w-px shrink-0 bg-line sm:h-5" aria-hidden="true" />
            <span className="inline-flex origin-left scale-[0.68] min-[360px]:scale-[0.8] sm:scale-100">
              <Wordmark />
            </span>
          </Link>

          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-6">
              {NAV_LINKS.map((item) => {
                const active = item.to === "/" ? path === "/" : path === item.to || path.startsWith(`${item.to}/`);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex items-center gap-1.5 py-2 font-medium transition-[font-stretch,color] duration-300",
                        active ? "text-ink font-semibold font-stretch-125%" : "text-mute font-stretch-90% hover:text-ink",
                      )}
                    >
                      <span>{item.label}</span>
                      {item.to === "/stories" && (contestPhase === "live" || contestPhase === "upcoming") && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase",
                            contestPhase === "live"
                              ? "bg-[#FF3B81] text-white animate-pulse"
                              : "bg-[#D4FF3E] text-[#120d16]",
                          )}
                        >
                          {contestPhase === "live" ? "Live" : "Contest"}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/my-plan"
              className={cn(
                "hidden h-11 items-center gap-2 rounded-[3px] px-3.5 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-mist lg:inline-flex",
                path === "/my-plan" && "bg-mist",
              )}
            >
              <span>My Plan</span>
              {draftItems.length > 0 && (
                <span className="rounded-full bg-ink px-2 py-0.5 text-xs text-white">{draftItems.length}</span>
              )}
            </Link>

            {user ? (
              <Link
                to="/profile"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[3px] border border-line px-2.5 text-xs font-semibold whitespace-nowrap text-ink transition-colors hover:border-ink sm:h-11 sm:px-3.5 sm:text-sm"
              >
                <UserCircleIcon size={18} weight="bold" />
                <span className="hidden min-[380px]:inline">{user.full_name.split(" ")[0] || "Profile"}</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-10 shrink-0 items-center rounded-[3px] bg-ink px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-soot sm:h-11 sm:px-4 sm:text-sm"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="grid size-10 shrink-0 place-items-center rounded-[3px] border border-line text-ink hover:border-ink sm:size-11 lg:hidden"
            >
              {menuOpen ? <XIcon size={20} weight="bold" /> : <ListIcon size={20} weight="bold" />}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation menu">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-xs" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-4">
              <div className="flex min-w-0 items-center gap-2">
                <img src={adityaLogo} alt="Aditya University" className="h-5 w-auto shrink-0 object-contain" />
                <span className="h-4 w-px shrink-0 bg-line" aria-hidden="true" />
                <span className="inline-flex origin-left scale-[0.72]">
                  <Wordmark />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="grid size-11 shrink-0 place-items-center rounded-[3px] border border-line text-ink"
              >
                <XIcon size={18} weight="bold" />
              </button>
            </div>

            <nav aria-label="Mobile menu" className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {[
                { to: "/", label: "Home" },
                { to: "/events", label: "Events" },
                { to: "/food", label: "Food & Stalls" },
                { to: "/offers", label: "Food Offers" },
                { to: "/games", label: "Mini-Games" },
                { to: "/stories", label: "Stories" },
                { to: "/diaries", label: "Daily Diaries" },
                { to: "/map", label: "Festival Map" },
                { to: "/ask", label: "Ask COLOURS AI" },
                { to: "/my-plan", label: draftItems.length ? `My Plan (${draftItems.length})` : "My Plan" },
                user ? { to: "/profile", label: `Profile (${user.full_name.split(" ")[0]})` } : { to: "/login", label: "Sign in (Student / Outer)" },
              ].map((item) => {
                const active = item.to === "/" ? path === "/" : path === item.to || path.startsWith(`${item.to}/`);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      "flex h-11 items-center rounded-[3px] px-3 text-sm font-semibold transition-colors",
                      active ? "bg-ink text-white" : "text-ink hover:bg-mist",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}

export function Dock() {
  const { path } = useLocation();

  const tabs = [
    { to: "/", label: "Home", icon: <HouseIcon size={18} weight="bold" /> },
    { to: "/events", label: "Events", icon: <CalendarBlankIcon size={18} weight="bold" /> },
    { to: "/food", label: "Food", icon: <ForkKnifeIcon size={18} weight="bold" /> },
    { to: "/stories", label: "Stories", icon: <CameraIcon size={18} weight="bold" /> },
    { to: "/map", label: "Map", icon: <MapTrifoldIcon size={18} weight="bold" /> },
  ];

  const isMoreActive = ["/diaries", "/offers", "/games", "/my-plan", "/ask", "/login", "/profile"].some(
    (p) => path === p || path.startsWith(`${p}/`),
  );

  return (
    <nav aria-label="Mobile sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="flex h-16 gap-0.5 px-1 py-1.5">
        {tabs.map((t) => {
          const on = t.to === "/" ? path === "/" : path === t.to || path.startsWith(`${t.to}/`);
          return (
            <li key={t.to} className="min-w-0 flex-1">
              <Link
                to={t.to}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-[3px] px-0.5 text-[10px] font-semibold transition-colors",
                  on ? "bg-ink text-white" : "text-ink hover:bg-mist",
                )}
              >
                {t.icon}
                <span className="max-w-full truncate">{t.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("colours-open-menu"))}
            aria-label="More options"
            className={cn(
              "flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-[3px] px-0.5 text-[10px] font-semibold transition-colors",
              isMoreActive ? "bg-ink text-white" : "text-ink hover:bg-mist",
            )}
          >
            <SquaresFourIcon size={18} weight="bold" />
            <span className="max-w-full truncate">More</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function Toast() {
  const { toastText } = useApp();
  if (!toastText) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
      <div className="pointer-events-auto rounded-[3px] bg-ink px-4 py-3 text-sm font-semibold text-white shadow-lg">
        {toastText}
      </div>
    </div>
  );
}
