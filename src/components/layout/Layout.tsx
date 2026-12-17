import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { cn } from "@/utils/cn";
import { Link, ScrollToTop, useLocation } from "@/lib/router";
import { festival } from "@/data";
import { Icon, type IconName } from "../ui/Icon";
import { HamburgerMorph } from "../ui/glass";
import { BrushDivider, Button, Logo, Marquee } from "../ui/primitives";
import { ToastHost } from "../ui/toast";
import { InstallAppButton, PWAOverlays } from "../pwa/PWAUI";
import { FloatingChat } from "../ai/FloatingChat";
import { usePlan } from "@/lib/plan";

const BOTTOM: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/stalls", label: "Explore", icon: "compass" },
  { to: "/map", label: "Map", icon: "map" },
  { to: "/plan", label: "My Plan", icon: "plan" },
  { to: "/ai", label: "AI", icon: "sparkle" },
];

const DESKTOP: { to: string; label: string }[] = [
  { to: "/", label: "Home" },
  { to: "/stalls", label: "Explore" },
  { to: "/food", label: "Food" },
  { to: "/games", label: "Games" },
  { to: "/map", label: "Map" },
  { to: "/sports", label: "Events" },
  { to: "/plan", label: "My Plan" },
  { to: "/ai", label: "AI Assistant" },
];

const DRAWER: { to: string; label: string; icon: IconName; note?: string }[] = [
  { to: "/welcome", label: "Festival Welcome", icon: "play" },
  { to: "/stalls", label: "Explore All 152 Stalls", icon: "compass" },
  { to: "/food", label: "Food Stalls (45 Cats)", icon: "fork" },
  { to: "/games", label: "Game Stalls (25 Cats)", icon: "sparkle" },
  { to: "/categories", label: "All Categories", icon: "grid" },
  { to: "/offers", label: "Special Offers", icon: "tag" },
  { to: "/sports", label: "Sports (23 Events)", icon: "flame" },
  { to: "/culturals", label: "Culturals (5 Showcases)", icon: "star" },
  { to: "/creo", label: "Creo (9 Contests)", icon: "star" },
  { to: "/about", label: "About & Auction Rules", icon: "info" },
  { to: "/contact", label: "Contact", icon: "mail" },
  { to: "/admin", label: "Admin Portal", icon: "shield" },
];

function Header() {
  const [open, setOpen] = useState(false);
  const { path } = useLocation();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-[#F5B82E] focus:px-4 focus:py-2 focus:font-bold focus:text-[#241A16]"
      >
        Skip to content
      </a>

      <header className="glass-burgundy sticky top-0 z-40 text-white transition-all duration-300">
        <div className="wrap flex h-14 items-center justify-between gap-1.5 sm:h-16 sm:gap-4 lg:h-[4.25rem]">
          <Link to="/" aria-label="COLOURS 2027 home" className="shrink-0">
            <span className="hidden sm:block">
              <Logo />
            </span>
            <span className="sm:hidden">
              <Logo compact />
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-0.5 rounded-full border border-white/15 bg-white/8 p-1 backdrop-blur-md xl:gap-1 lg:flex">
            {DESKTOP.map((n) => {
              const active = n.to === "/" ? path === "/" : path === n.to || path.startsWith(n.to + "/");
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  exact={n.to === "/"}
                  className={cn(
                    "tap relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-200 xl:px-3.5 xl:text-sm",
                    active ? "font-bold text-[#FFC928]" : "text-[#FFF8E9]/85 hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-full bg-white/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_-4px_rgba(240,68,155,0.4)]"
                    />
                  )}
                  <span className="relative z-10">{n.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/stalls"
              aria-label="Search stalls and dishes"
              className="tap hidden size-8 place-items-center rounded-full border border-white/15 bg-white/10 text-[#FFF8E9]/90 transition hover:bg-white/20 hover:text-white min-[420px]:grid sm:size-9"
            >
              <Icon name="search" size={15} />
            </Link>
            <Link
              to="/offers"
              aria-label="Special offers & alerts"
              className="tap relative grid size-8 place-items-center rounded-full border border-white/15 bg-white/10 text-[#FFF8E9]/90 transition hover:bg-white/20 hover:text-[#FFC928] sm:size-9"
            >
              <Icon name="bell" size={15} />
              <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#F0449B] ring-2 ring-[#65152D]" />
            </Link>
            <InstallAppButton variant="header" className="hidden lg:inline-flex" />
            <InstallAppButton variant="mobile" className="lg:hidden" />
            <Button to="/stalls" tone="mustard" size="sm" className="hidden 2xl:inline-flex">
              Order &amp; Explore
            </Button>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              className="tap grid size-8 shrink-0 place-items-center rounded-full border border-white/15 bg-white/12 text-white transition hover:bg-white/22 sm:size-10 lg:hidden"
            >
              <HamburgerMorph open={open} className="size-4 sm:size-5" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.button
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-[#17151B]/65 backdrop-blur-md"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ x: "100%", opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0.6 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="glass-dark absolute inset-y-2 right-2 flex w-[86vw] max-w-sm flex-col overflow-y-auto rounded-3xl p-5 text-white"
            >
              <div className="mb-6 flex items-center justify-between">
                <Logo />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="tap grid size-10 place-items-center rounded-full border border-white/25 bg-white/10 text-white"
                >
                  <HamburgerMorph open={true} />
                </button>
              </div>
              <p className="mb-4 rounded-2xl border border-white/15 bg-[#65152D]/65 p-3.5 text-xs font-medium text-[#FFF8E9]">
                {festival.event} · <span className="font-bold text-[#FFC928]">{festival.dates}</span>
              </p>
              <div className="mb-4">
                <InstallAppButton variant="footer" className="w-full justify-center" />
              </div>
              <nav aria-label="More pages" className="flex flex-col gap-1">
                {DRAWER.map((d, i) => (
                  <motion.div
                    key={d.to}
                    initial={{ opacity: 0, x: 18 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.04 + i * 0.025, duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Link
                      to={d.to}
                      className="tap flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 text-base font-semibold text-[#FFF8E9] transition hover:bg-white/12"
                      activeClassName="!bg-gradient-to-r from-[#E94336] to-[#F0449B] !text-white !font-bold shadow-md"
                    >
                      <Icon name={d.icon} size={19} />
                      {d.label}
                      {d.note && (
                        <span className="ml-auto rounded-full border border-white/25 px-2 py-0.5 text-[0.6rem] uppercase tracking-wider">
                          {d.note}
                        </span>
                      )}
                    </Link>
                  </motion.div>
                ))}
              </nav>
              <p className="mt-auto pt-8 text-xs text-[#FFF8E9]/70">
                Taste the Festival. Feel the Flavour.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function BottomNav() {
  const plan = usePlan();
  const { path } = useLocation();
  return (
    <nav
      aria-label="Primary"
      className="glass-dark fixed inset-x-2.5 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-full p-1 lg:hidden"
    >
      <ul className="grid grid-cols-5 gap-1">
        {BOTTOM.map((b) => {
          const active = b.to === "/" ? path === "/" : path === b.to || path.startsWith(b.to + "/");
          return (
            <li key={b.to}>
              <Link
                to={b.to}
                exact={b.to === "/"}
                className={cn(
                  "tap group relative flex min-h-[3.05rem] flex-col items-center justify-center gap-0.5 rounded-full text-[0.62rem] font-semibold transition-colors duration-200",
                  active ? "text-white font-bold" : "text-[#FFF8E9]/75 hover:text-white",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-pill"
                    transition={{ type: "spring", stiffness: 390, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-full bg-gradient-to-tr from-[#E94336] to-[#F0449B] shadow-[0_6px_18px_-3px_rgba(240,68,155,0.75)]"
                  />
                )}
                <motion.span
                  animate={active ? { scale: 1.15, y: -1 } : { scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 24 }}
                  className="inline-flex"
                >
                  <Icon name={b.icon} size={18} stroke={2.1} />
                </motion.span>
                <span className="relative z-10">{b.label}</span>
                {b.to === "/plan" && plan.items.length > 0 && (
                  <span className="absolute right-2.5 top-1 grid size-4 place-items-center rounded-full bg-[#FFC928] text-[0.58rem] font-bold text-[#17151B]">
                    {plan.items.length}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-[#65152D] to-[#17151B] pb-nav text-white lg:pb-0">
      <BrushDivider fill="#FFF8E9" flip className="-mb-1" />
      <Marquee
        className="border-y border-white/15 bg-white/8 py-3 text-xs font-bold uppercase tracking-[0.22em] text-[#FFF8E9] backdrop-blur-md"
        items={["Taste the Festival", "Feel the Flavour", "January 7–9, 2027", "152 Food & Game Stalls", "Live Events", "Sports · Culturals · Creo", "Aditya University"]}
      />
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs font-serif-accent text-2xl font-bold italic leading-snug text-[#FFF6DE]">
            Taste the Festival. <span className="text-[#F5B82E]">Feel the Flavour.</span>
          </p>
          <p className="mt-5 flex items-center gap-2 text-sm text-[#FFF6DE]/80">
            <Icon name="calendar" size={16} className="text-[#F5B82E]" /> {festival.dates}
          </p>
          <p className="mt-2 flex items-start gap-2 text-sm text-[#FFF6DE]/80">
            <Icon name="pin" size={16} className="mt-0.5 shrink-0 text-[#F28C28]" /> {festival.venue}
          </p>
          <InstallAppButton variant="footer" className="mt-6" />
        </div>
        <FooterCol
          title="Discover"
          links={[
            ["/stalls", "Explore food stalls"],
            ["/map", "Interactive ground map"],
            ["/offers", "Festival offers"],
            ["/categories", "Food categories"],
            ["/welcome", "Festival welcome film"],
          ]}
        />
        <FooterCol
          title="Plan & AI"
          links={[
            ["/plan", "My Plan"],
            ["/ai", "COLOURS AI Assistant"],
            ["/ai?agent=recommend", "Food Recommendation"],
            ["/ai?agent=dayplan", "Day Plan Agent"],
          ]}
        />
        <FooterCol
          title="Festival"
          links={[
            ["/about", "About COLOURS 2027"],
            ["/contact", "Contact & Venue"],
            ["/register", "Stall Information"],
            ["/admin", "Admin Portal"],
          ]}
        />
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-col gap-2 py-6 text-xs text-[#FFF6DE]/70 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2027 {festival.institution} · {festival.event}
          </p>
          <p>Stall names, menus, prices and positions shown are sample data pending verification.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="font-display text-xs uppercase tracking-[0.2em] text-[#F5B82E]">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-[#FFF6DE]/80">
        {links.map(([to, label]) => (
          <li key={to + label}>
            <Link to={to} className="inline-flex min-h-7 items-center transition hover:text-[#F5B82E]">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Layout({ children, hideFooter }: { children: ReactNode; hideFooter?: boolean }) {
  const { path } = useLocation();
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col">
        <ScrollToTop />
        <Header />
        <main id="main" tabIndex={-1} className={cn("flex-1 outline-none", hideFooter && "pb-nav lg:pb-0")}>
          <AnimatePresence mode="wait">
            <motion.div
              key={path}
              initial={{ opacity: 0, y: 10, scale: 0.992 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
        {!hideFooter && <Footer />}
        <BottomNav />
        <FloatingChat />
        <ToastHost />
        <PWAOverlays />
      </div>
    </MotionConfig>
  );
}
