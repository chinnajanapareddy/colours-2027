import { announcements, festival, offers } from "@/data";
import { Link } from "@/lib/router";
import { useFavourites } from "@/lib/favourites";
import { usePlan } from "@/lib/plan";
import { useTheme } from "@/lib/theme";
import { Icon } from "@/components/ui/Icon";
import { Button, PageHeader } from "@/components/ui/primitives";

export default function ProfilePage() {
  const plan = usePlan();
  const favs = useFavourites();
  const { theme, toggleTheme } = useTheme();
  const savedFavouriteCount = favs.filter((id) => id.startsWith("stall:") || id.startsWith("dish:")).length;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-nav text-[var(--text)] lg:pb-12">
      <PageHeader
        eyebrow="COLOURS 2027 · Visitor Hub"
        title={
          <>
            My Festival <span className="italic text-[var(--primary)]">Profile</span>
          </>
        }
      >
        Your saved itinerary, favourite stalls and dishes, active offers, and theme preferences on this device.
      </PageHeader>

      <div className="wrap py-8 sm:py-12">
        {/* Identity & Summary Card */}
        <div className="card-fest flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#861F35] to-[#F28C28] font-serif text-2xl font-bold text-white shadow-md">
              C27
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                {festival.institution}
              </p>
              <h2 className="font-serif text-2xl font-bold text-[var(--text)]">Festival Guest</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {festival.dates} · {festival.venue}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button to="/plan" tone="burgundy" size="sm" icon="plan">
              Open My Plan
            </Button>
            <Button to="/admin" tone="cream" size="sm" icon="shield">
              Admin Console
            </Button>
          </div>
        </div>

        {/* 3 Summary Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-3 sm:gap-4">
          <Link to="/plan" className="card-fest lift p-4 text-center">
            <Icon name="plan" size={20} className="mx-auto text-[var(--primary)]" />
            <p className="mt-2 font-serif text-2xl font-bold text-[var(--text)]">{plan.items.length}</p>
            <p className="text-xs font-medium text-[var(--text-muted)]">My Plan items</p>
          </Link>
          <Link to="/favorites" className="card-fest lift p-4 text-center">
            <Icon name="heart" size={20} className="mx-auto text-[var(--primary)]" />
            <p className="mt-2 font-serif text-2xl font-bold text-[var(--text)]">{savedFavouriteCount}</p>
            <p className="text-xs font-medium text-[var(--text-muted)]">Favourites</p>
          </Link>
          <Link to="/offers" className="card-fest lift p-4 text-center">
            <Icon name="tag" size={20} className="mx-auto text-[var(--orange)]" />
            <p className="mt-2 font-serif text-2xl font-bold text-[var(--text)]">{offers.length}</p>
            <p className="text-xs font-medium text-[var(--text-muted)]">Live Offers</p>
          </Link>
        </div>

        {/* Settings & Shortcuts List */}
        <div className="card-fest mt-6 divide-y divide-[var(--border)] overflow-hidden">
          <div className="flex items-center justify-between gap-4 p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
                <Icon name="sparkle" size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-[var(--text)]">Appearance Mode</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Currently using {theme === "night" ? "Night Mode (Deep Charcoal)" : "Morning Mode (Festival Warm)"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              className="tap rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)]"
            >
              Switch to {theme === "night" ? "Morning" : "Night"}
            </button>
          </div>

          <Link to="/about#auction" className="flex items-center justify-between gap-4 p-4 transition hover:bg-[var(--surface-2)] sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[var(--surface-2)] text-[var(--orange)]">
                <Icon name="bell" size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-[var(--text)]">Festival Notifications &amp; Auction Rules</p>
                <p className="text-xs text-[var(--text-muted)]">{announcements.length} official festival announcements</p>
              </div>
            </div>
            <Icon name="arrow" size={16} className="text-[var(--text-muted)]" />
          </Link>

          <Link to="/contact" className="flex items-center justify-between gap-4 p-4 transition hover:bg-[var(--surface-2)] sm:p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-[var(--surface-2)] text-[var(--primary)]">
                <Icon name="mail" size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-[var(--text)]">Help &amp; Support</p>
                <p className="text-xs text-[var(--text-muted)]">Venue map, contacts, and festival desk info</p>
              </div>
            </div>
            <Icon name="arrow" size={16} className="text-[var(--text-muted)]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
