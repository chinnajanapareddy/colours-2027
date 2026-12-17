import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import adityaLogo from "@/assets/aditya-logo.png";
import { cn } from "@/utils/cn";
import { Link, navigate, ScrollToTop, useLocation } from "@/lib/router";
import { announcements, festival, offers } from "@/data";
import { Icon, type IconName } from "../ui/Icon";
import { HamburgerMorph } from "../ui/glass";
import { BrushDivider, Logo, Marquee } from "../ui/primitives";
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const { path } = useLocation();

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
  }, [path]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQ.trim();
    setSearchOpen(false);
    navigate(q ? `/stalls?q=${encodeURIComponent(q)}` : "/stalls");
  };

  return (
    <>
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-[#FFC928] focus:px-4 focus:py-2 focus:font-bold focus:text-[#17151B]"
      >
        Skip to content
      </a>

      {/* Floating Liquid Glass Pill Header (zero full-width burgundy rectangle, zero install button) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-2 pt-2 sm:px-5 sm:pt-3">
        <div
          className={cn(
            "pointer-events-auto relative mx-auto flex h-12 max-w-7xl items-center justify-between gap-1.5 overflow-hidden rounded-full border px-2.5 transition-all duration-300 min-[390px]:h-13 min-[390px]:gap-2 min-[390px]:px-3 sm:h-14 sm:px-4 lg:h-[3.75rem] lg:px-5",
            scrolled
              ? "border-white/22 bg-[#0A0B14]/88 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_18px_46px_-12px_rgba(0,0,0,0.75)]"
              : "border-white/18 bg-[#0E0E1A]/68 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_14px_36px_-12px_rgba(0,0,0,0.55)]",
          )}
        >
          {/* Subtle pink, orange & violet ambient glow inside the floating pill */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-8 -top-6 size-28 rounded-full bg-[#F0449B]/18 blur-2xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/3 -bottom-8 size-28 rounded-full bg-[#FF8A25]/14 blur-2xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -top-6 size-28 rounded-full bg-[#7C3AED]/18 blur-2xl"
          />

          {/* LEFT: Aditya University official logo + thin vertical separator + COLOURS '27 */}
          <Link to="/" aria-label="COLOURS 2027 home" className="tap relative z-10 flex shrink-0 items-center gap-1.5 min-[390px]:gap-2 sm:gap-2.5">
            <img
              src={adityaLogo}
              alt="Aditya University"
              className="h-5.5 w-auto object-contain drop-shadow-sm min-[390px]:h-7 sm:h-8"
            />
            <span aria-hidden="true" className="h-4 w-px bg-white/25 min-[390px]:h-5" />
            <span className="font-display text-[13px] uppercase italic tracking-wide text-white min-[390px]:text-sm sm:text-base">
              COLOURS <span className="text-[#FFC928]">&apos;27</span>
            </span>
          </Link>

          {/* CENTER: Balanced desktop glass navigation */}
          <nav aria-label="Main" className="relative z-10 hidden items-center gap-0.5 lg:flex xl:gap-1">
            {DESKTOP.map((n) => {
              const active = n.to === "/" ? path === "/" : path === n.to || path.startsWith(n.to + "/");
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  exact={n.to === "/"}
                  className={cn(
                    "tap relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-200 xl:px-3.5 xl:text-sm",
                    active ? "font-bold text-[#FFC928]" : "text-white/80 hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-full border border-white/22 bg-white/16 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                    />
                  )}
                  <span className="relative z-10">{n.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* RIGHT: Animated Search button + Notifications button + Animated Hamburger (mobile) */}
          <div className="relative z-10 flex shrink-0 items-center gap-1 min-[390px]:gap-1.5 sm:gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.06 }}
              onClick={() => {
                setNotifOpen(false);
                setSearchOpen((v) => !v);
              }}
              aria-label="Search stalls, dishes and games"
              aria-expanded={searchOpen}
              className={cn(
                "grid size-7.5 place-items-center rounded-full border transition min-[390px]:size-8.5 sm:size-9",
                searchOpen
                  ? "border-[#FFC928] bg-[#FFC928] text-[#17151B]"
                  : "border-white/18 bg-white/10 text-white hover:bg-white/20",
              )}
            >
              <Icon name={searchOpen ? "close" : "search"} size={14} />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.06 }}
              onClick={() => {
                setSearchOpen(false);
                setNotifOpen((v) => !v);
              }}
              aria-label="Festival announcements and offers"
              aria-expanded={notifOpen}
              className={cn(
                "relative grid size-7.5 place-items-center rounded-full border transition min-[390px]:size-8.5 sm:size-9",
                notifOpen
                  ? "border-[#F0449B] bg-[#F0449B] text-white"
                  : "border-white/18 bg-white/10 text-white hover:bg-white/20",
              )}
            >
              <Icon name="bell" size={14} />
              {(announcements.length > 0 || offers.length > 0) && (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#F0449B] ring-2 ring-[#0E0E1A]" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setNotifOpen(false);
                setOpen((v) => !v);
              }}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              className="tap grid size-7.5 shrink-0 place-items-center rounded-full border border-white/18 bg-white/10 text-white transition hover:bg-white/20 min-[390px]:size-8.5 sm:size-9 lg:hidden"
            >
              <HamburgerMorph open={open} className="size-4" />
            </button>
          </div>
        </div>

        {/* Animated Search Popover directly beneath floating pill */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="pointer-events-auto glass-dark mx-auto mt-2 max-w-2xl rounded-3xl p-3.5 text-white"
            >
              <form onSubmit={submitSearch} className="flex items-center gap-2">
                <Icon name="search" size={16} className="ml-1 shrink-0 text-[#FFC928]" />
                <input
                  autoFocus
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search biryani, dosa, momos, stall #027, Scary House…"
                  className="h-9 min-w-0 flex-1 bg-transparent text-sm font-medium text-white placeholder:text-white/60 focus:outline-none"
                />
                <button
                  type="submit"
                  className="tap shrink-0 rounded-full bg-gradient-to-r from-[#FF8A25] to-[#F0449B] px-4 py-1.5 text-xs font-extrabold text-white"
                >
                  Search
                </button>
              </form>
              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                {["Biryani", "Momos", "Chai Adda", "Pizza", "Desserts", "Scary House"].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/stalls?q=${encodeURIComponent(tag)}`);
                    }}
                    className="tap rounded-full border border-white/18 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90 hover:bg-white/20"
                  >
                    {tag}
                  </button>
                ))}
                <Link
                  to="/map"
                  onClick={() => setSearchOpen(false)}
                  className="ml-auto rounded-full bg-[#FFC928]/20 px-2.5 py-1 text-[11px] font-bold text-[#FFC928]"
                >
                  Open 152-Stall Map →
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Announcements & Offers Notifications Popover */}
        <AnimatePresence>
          {notifOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="pointer-events-auto glass-dark ml-auto mr-0 mt-2 max-w-sm rounded-3xl p-4 text-white sm:mr-2"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#FFC928]">
                  Festival Updates &amp; Deals
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="grid size-6 place-items-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
                >
                  <Icon name="close" size={12} />
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <Link
                  to="/offers"
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-2xl border border-white/15 bg-white/10 p-2.5 transition hover:bg-white/16"
                >
                  <div className="font-extrabold text-[#FFC928]">{offers.length} Active Food Offers</div>
                  <div className="mt-0.5 text-white/80">Tap to browse verified festival combos &amp; discounts.</div>
                </Link>
                {announcements.slice(0, 2).map((a) => (
                  <Link
                    key={a.id}
                    to="/about#auction"
                    onClick={() => setNotifOpen(false)}
                    className="block rounded-2xl border border-white/15 bg-white/10 p-2.5 transition hover:bg-white/16"
                  >
                    <div className="font-bold text-white">{a.title}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-white/75">{a.body}</div>
                  </Link>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
              className="absolute inset-0 bg-[#0A0B14]/70 backdrop-blur-md"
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
  const darkTop = path === "/" || path === "/welcome" || path === "/map" || path === "/ai";
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col">
        <ScrollToTop />
        <Header />
        {/* Top clearance spacer matching the route backdrop so the fixed floating pill never overlaps content */}
        <div
          aria-hidden="true"
          className={cn(
            "h-[4.1rem] shrink-0 sm:h-[4.4rem] lg:h-[4.75rem]",
            darkTop ? "bg-[#17151B]" : "bg-[#65152D]",
          )}
        />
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
