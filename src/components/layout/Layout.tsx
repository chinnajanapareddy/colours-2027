import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import adityaLogo from "@/assets/aditya-logo.png";
import { cn } from "@/utils/cn";
import { Link, navigate, ScrollToTop, useLocation } from "@/lib/router";
import { ThemeToggleButton } from "@/lib/theme";
import { announcements, festival, offers } from "@/data";
import { Icon, type IconName } from "../ui/Icon";
import { BlurCrossfadeIcon } from "../ui/motion";
import { HamburgerMorph } from "../ui/glass";
import { Logo } from "../ui/primitives";
import { ToastHost } from "../ui/toast";
import { InstallAppButton, PWAOverlays } from "../pwa/PWAUI";
import { FloatingChat } from "../ai/FloatingChat";
import { usePlan } from "@/lib/plan";

const BOTTOM: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/events", label: "Events", icon: "calendar" },
  { to: "/food", label: "Food", icon: "fork" },
  { to: "/map", label: "Map", icon: "map" },
  { to: "/plan", label: "My Plan", icon: "plan" },
];

const DESKTOP: { to: string; label: string }[] = [
  { to: "/", label: "Home" },
  { to: "/events", label: "Events" },
  { to: "/food", label: "Food" },
  { to: "/map", label: "Map" },
  { to: "/plan", label: "My Plan" },
  { to: "/ai", label: "AI Assistant" },
];

const DRAWER_MAIN: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/events", label: "Events & Highlights", icon: "calendar" },
  { to: "/stalls", label: "Discover & Explore Stalls", icon: "compass" },
  { to: "/food", label: "Food Stalls", icon: "fork" },
  { to: "/map", label: "Festival Map", icon: "map" },
  { to: "/sports", label: "Sports", icon: "flame" },
  { to: "/offers", label: "Special Offers", icon: "tag" },
  { to: "/games", label: "Games", icon: "sparkle" },
  { to: "/plan", label: "My Plan", icon: "plan" },
  { to: "/ai", label: "AI Assistants", icon: "sparkle" },
];

const DRAWER_ACCOUNT: { to: string; label: string; icon: IconName }[] = [
  { to: "/profile", label: "Profile & Settings", icon: "user" },
  { to: "/about", label: "About & Auction Rules", icon: "info" },
  { to: "/contact", label: "Help & Support", icon: "mail" },
];

function Header({
  menuOpen,
  onToggleMenu,
  onCloseMenu,
}: {
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const { path } = useLocation();

  useEffect(() => {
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
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQ.trim();
    setSearchOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  return (
    <>
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:font-bold focus:text-white"
      >
        Skip to content
      </a>

      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 border-b border-[var(--border)] bg-[var(--surface)]/95 pt-[env(safe-area-inset-top)]">
        <div
          className={cn(
            "pointer-events-auto relative mx-auto flex h-12 max-w-7xl items-center justify-between gap-1.5 px-3 transition-all duration-200 min-[390px]:h-13 min-[390px]:gap-2 min-[390px]:px-4 sm:h-14 lg:h-16 lg:px-6",
            scrolled && "shadow-[0_3px_12px_rgba(25,22,21,0.05)]",
          )}
        >
          {/* LEFT: Aditya University official logo + thin vertical separator + COLOURS '27 */}
          <Link to="/" aria-label="COLOURS 2027 home" className="tap relative z-10 flex min-w-0 shrink-0 items-center gap-1.5 min-[390px]:gap-2 sm:gap-2.5">
            <img
              src={adityaLogo}
              alt="Aditya University"
              className="h-5 w-auto object-contain min-[390px]:h-6.5 sm:h-8"
            />
            <span aria-hidden="true" className="h-4 w-px bg-[var(--border)] min-[390px]:h-5" />
            <span className="font-serif text-[13px] font-bold tracking-tight text-[var(--text)] min-[390px]:text-sm sm:text-base">
              COLOURS <span className="text-[var(--primary)] in-[[data-theme='night']]:text-[var(--gold)]">&apos;27</span>
            </span>
          </Link>

          {/* Desktop navigation */}
          <nav aria-label="Main" className="relative z-10 hidden items-center gap-0.5 lg:flex xl:gap-1">
            {DESKTOP.map((n) => {
              const active = n.to === "/" ? path === "/" : path === n.to || path.startsWith(n.to + "/");
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  exact={n.to === "/"}
                  className={cn(
                    "tap relative whitespace-nowrap px-2.5 py-2 text-[13px] font-medium transition-colors duration-200 xl:px-3.5 xl:text-sm",
                    active ? "font-semibold text-[var(--primary)]" : "text-[var(--text-muted)] hover:text-[var(--text)]",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--primary)]"
                    />
                  )}
                  <span className="relative z-10">{n.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* RIGHT: Search, Bell (sm+), Sun/Moon Theme Toggle, Profile (sm+), and Hamburger (mobile) */}
          <div className="relative z-10 flex shrink-0 items-center gap-1 min-[390px]:gap-1.5 sm:gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                onCloseMenu();
                setNotifOpen(false);
                setSearchOpen((v) => !v);
              }}
              aria-label="Search events, food, stalls and locations"
              aria-expanded={searchOpen}
              className={cn(
                "grid size-8 place-items-center rounded-full border transition min-[390px]:size-8.5 sm:size-9",
                searchOpen
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)]",
              )}
            >
              <BlurCrossfadeIcon stateKey={searchOpen ? "close" : "search"} name={searchOpen ? "close" : "search"} size={14} />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                onCloseMenu();
                setSearchOpen(false);
                setNotifOpen((v) => !v);
              }}
              aria-label="Festival announcements and offers"
              aria-expanded={notifOpen}
              className={cn(
                "relative hidden size-9 place-items-center rounded-full border transition sm:grid",
                notifOpen
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)]",
              )}
            >
              <Icon name="bell" size={14} />
              {(announcements.length > 0 || offers.length > 0) && (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[var(--orange)] ring-2 ring-[var(--surface)]" />
              )}
            </motion.button>

            <ThemeToggleButton className="!size-8 min-[390px]:!size-8.5 sm:!size-9" />

            <Link
              to="/profile"
              aria-label="My Profile and Settings"
              className={cn(
                "tap hidden size-9 place-items-center rounded-full border transition sm:grid",
                path === "/profile"
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)]",
              )}
            >
              <Icon name="user" size={14} />
            </Link>

            <Link to="/register" className="hidden min-h-9 items-center gap-1.5 rounded-full bg-[var(--primary)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--primary-hover)] lg:inline-flex">
              Register <Icon name="arrow" size={13} />
            </Link>

            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setNotifOpen(false);
                onToggleMenu();
              }}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-global-drawer"
              className="tap grid size-8 shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] min-[390px]:size-8.5 sm:size-9 lg:hidden"
            >
              <HamburgerMorph open={menuOpen} className="size-4" />
            </button>
          </div>
        </div>

        {/* Search Popover */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="glass-white pointer-events-auto mx-auto mt-2 max-w-2xl rounded-3xl p-3.5 text-[var(--text)]"
            >
              <form onSubmit={submitSearch} className="flex items-center gap-2">
                <Icon name="search" size={16} className="ml-1 shrink-0 text-[var(--primary)]" />
                <input
                  autoFocus
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search events, food, stalls or places…"
                  className="h-9 min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="tap shrink-0 rounded-full bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)]"
                >
                  Search
                </button>
              </form>
              <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2.5">
                {["Biryani", "Momos", "Chai Adda", "Pizza", "Desserts", "Scary House"].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/search?q=${encodeURIComponent(tag)}`);
                    }}
                    className="tap rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] hover:border-[var(--primary)]"
                  >
                    {tag}
                  </button>
                ))}
                <Link
                  to="/map"
                  onClick={() => setSearchOpen(false)}
                  className="ml-auto rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)]"
                >
                  Open festival map →
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Announcements & Offers Popover */}
        <AnimatePresence>
          {notifOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="glass-white pointer-events-auto ml-auto mr-0 mt-2 max-w-sm rounded-3xl p-4 text-[var(--text)] sm:mr-2"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                  Festival Updates &amp; Deals
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="grid size-6 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <Icon name="close" size={12} />
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <Link
                  to="/offers"
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-2.5 transition hover:border-[var(--primary)]"
                >
                  <div className="font-bold text-[var(--primary)]">{offers.length} Active Food Offers</div>
                  <div className="mt-0.5 text-[var(--text-muted)]">Tap to browse verified festival combos &amp; discounts.</div>
                </Link>
                {announcements.slice(0, 2).map((a) => (
                  <Link
                    key={a.id}
                    to="/about#auction"
                    onClick={() => setNotifOpen(false)}
                    className="block rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5 transition hover:border-[var(--primary)]"
                  >
                    <div className="font-bold text-[var(--text)]">{a.title}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">{a.body}</div>
                  </Link>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}

/**
 * Single unified Mobile Navigation Drawer shared by both the Top Hamburger Button
 * and the Bottom Navigation "More" Button (and Home "More" category shortcut).
 */
function MobileMenuDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const isAdminAuthenticated =
    typeof window !== "undefined" && Boolean(sessionStorage.getItem("colours_admin_jwt"));

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          id="mobile-global-drawer"
          className="fixed inset-0 z-[80] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Festival Navigation Menu"
        >
          <motion.button
            type="button"
            aria-label="Close navigation menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-[#39231E]/45 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: "100%", opacity: 0.75 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0.75 }}
            transition={{ type: "spring", stiffness: 330, damping: 32 }}
            className="glass-white absolute inset-y-2 right-2 flex w-[86vw] max-w-sm flex-col overflow-y-auto rounded-3xl p-5 text-[var(--text)]"
          >
            <div className="mb-5 flex items-center justify-between">
              <Logo />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="tap grid size-11 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]"
              >
                <HamburgerMorph open={true} />
              </button>
            </div>

            <p className="mb-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs font-medium text-[var(--text)]">
              {festival.event} · <span className="font-bold text-[var(--primary)]">{festival.dates}</span>
            </p>

            <div className="mb-4">
              <InstallAppButton variant="footer" className="w-full justify-center" />
            </div>

            <nav aria-label="Festival navigation" className="flex flex-col gap-1">
              {DRAWER_MAIN.map((d, i) => (
                <motion.div
                  key={d.to}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.03 + i * 0.02, duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    to={d.to}
                    exact={d.to === "/"}
                    onClick={onClose}
                    className="tap flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 text-[15px] font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
                    activeClassName="!bg-[var(--primary)] !text-white !font-bold shadow-md"
                  >
                    <Icon name={d.icon} size={18} />
                    <span>{d.label}</span>
                  </Link>
                </motion.div>
              ))}

              <div aria-hidden="true" className="my-2.5 h-px bg-[var(--border)]" />

              {DRAWER_ACCOUNT.map((d) => (
                <Link
                  key={d.to}
                  to={d.to}
                  onClick={onClose}
                  className="tap flex min-h-11 items-center gap-3.5 rounded-2xl px-3.5 text-[15px] font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
                  activeClassName="!bg-[var(--primary)] !text-white !font-bold shadow-md"
                >
                  <Icon name={d.icon} size={18} />
                  <span>{d.label}</span>
                </Link>
              ))}

              {isAdminAuthenticated && (
                <Link
                  to="/admin"
                  onClick={onClose}
                  className="tap mt-1 flex min-h-11 items-center gap-3.5 rounded-2xl border border-[var(--primary)]/25 bg-[var(--accent-soft)] px-3.5 text-[15px] font-bold text-[var(--primary)]"
                >
                  <Icon name="shield" size={18} />
                  <span>Admin Console</span>
                  <span className="ml-auto rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    Admin
                  </span>
                </Link>
              )}
            </nav>

            <p className="mt-auto pt-6 text-xs text-[var(--text-muted)]">
              Taste the Festival. Feel the Flavour.
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function BottomNav() {
  const plan = usePlan();
  const { path } = useLocation();
  return (
    <nav
      aria-label="Primary"
      className="glass-white fixed inset-x-2.5 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-[1.25rem] p-1 lg:hidden"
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
                  "tap group relative flex min-h-[3.05rem] flex-col items-center justify-center gap-0.5 rounded-xl text-[0.68rem] font-semibold transition-colors duration-200",
                  active ? "font-bold text-white" : "text-[var(--text-muted)] hover:text-[var(--text)]",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-dock-pill"
                    transition={{ type: "spring", stiffness: 390, damping: 30 }}
                    className="absolute inset-0 -z-10 rounded-xl bg-[var(--primary)]"
                  />
                )}
                <motion.span
                  animate={active ? { scale: 1.12, y: -1 } : { scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 24 }}
                  className="inline-flex"
                >
                  <Icon name={b.icon} size={18} stroke={2.1} />
                </motion.span>
                <span className="relative z-10">{b.label}</span>
                {b.to === "/plan" && plan.items.length > 0 && (
                  <span className="absolute right-2.5 top-1 grid size-4 place-items-center rounded-full bg-[var(--gold)] text-[0.58rem] font-bold text-[#39231E]">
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
    <footer className="relative overflow-hidden border-t border-[var(--border)] bg-[var(--surface-2)] pb-nav text-[var(--text)] lg:pb-0">
      <div className="wrap grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr] sm:py-12">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs font-serif text-2xl font-bold italic leading-snug text-[var(--text)]">
            Taste the Festival. <span className="text-[var(--primary)]">Feel the Flavour.</span>
          </p>
          <p className="mt-5 flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <Icon name="calendar" size={16} className="text-[var(--primary)]" /> {festival.dates}
          </p>
          <p className="mt-2 flex items-start gap-2 text-sm text-[var(--text-muted)]">
            <Icon name="pin" size={16} className="mt-0.5 shrink-0 text-[var(--orange)]" /> {festival.venue}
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
            ["/profile", "My Profile & Settings"],
            ["/contact", "Contact & Venue"],
            ["/admin", "Admin Portal"],
          ]}
        />
      </div>
      <div className="border-t border-[var(--border)]">
        <div className="wrap flex flex-col gap-2 py-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between lg:pr-20">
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
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--primary)]">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-muted)]">
        {links.map(([to, label]) => (
          <li key={to + label}>
            <Link to={to} className="inline-flex min-h-7 items-center transition hover:text-[var(--primary)]">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Layout({ children, hideFooter, edgeToEdge }: { children: ReactNode; hideFooter?: boolean; edgeToEdge?: boolean }) {
  const { path } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const onOpen = () => setMenuOpen(true);
    window.addEventListener("colours:open-menu", onOpen);
    return () => window.removeEventListener("colours:open-menu", onOpen);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col">
        <ScrollToTop />
        <Header
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((v) => !v)}
          onCloseMenu={() => setMenuOpen(false)}
        />
        <MobileMenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
        <div
          aria-hidden="true"
          className="h-[calc(3rem+env(safe-area-inset-top))] shrink-0 bg-[var(--surface)] min-[390px]:h-[calc(3.25rem+env(safe-area-inset-top))] sm:h-[calc(3.5rem+env(safe-area-inset-top))] lg:h-[calc(4rem+env(safe-area-inset-top))]"
        />
        <main id="main" tabIndex={-1} className={cn("flex-1 outline-none", edgeToEdge && "min-h-0 overflow-hidden", hideFooter && !edgeToEdge && "pb-nav lg:pb-0")}>
          <AnimatePresence mode="wait">
            <motion.div
              key={path}
              initial={{ opacity: 0, y: 10, scale: 0.992 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={edgeToEdge ? "h-full min-h-0" : undefined}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
        {!hideFooter && <Footer />}
        <BottomNav />
        {!edgeToEdge && <FloatingChat />}
        <ToastHost />
        <PWAOverlays />
      </div>
    </MotionConfig>
  );
}
