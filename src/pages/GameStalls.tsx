import { useMemo, useState } from "react";
import { confirmedStalls, officialGameCategories, prohibitedGames, stallMatches } from "@/data";
import { StallCard } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { Button, EmptyState, PageHeader } from "@/components/ui/primitives";

export default function GameStalls() {
  const [q, setQ] = useState("");
  const [selectedCat, setSelectedCat] = useState("all");

  const gameCats = officialGameCategories();
  const allocatedGames = useMemo(() => {
    return confirmedStalls().filter((s) => {
      if (s.mainCategory !== "games") return false;
      if (!stallMatches(s, q)) return false;
      if (selectedCat !== "all" && s.subcategoryId !== selectedCat && !s.categoryIds.includes(selectedCat)) return false;
      return true;
    });
  }, [q, selectedCat]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow="Fete – Game Stalls"
        title={
          <>
            25 APPROVED <span className="text-[var(--gold)]">GAME</span> ARENAS
          </>
        }
      >
        Official proposed game stall categories for COLOURS 2027, including AR &amp; VR, Scary House, Archery, Jukebox, and skill challenges.
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        {/* Prohibited games strict notice */}
        <div className="mb-8 flex flex-col gap-3 rounded-3xl border-2 border-[var(--primary)]/30 bg-[var(--primary)]/8 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary)] text-white">
              <Icon name="alert" size={20} />
            </span>
            <div>
              <h2 className="font-display text-lg uppercase text-[var(--primary)]">Prohibited Games Policy</h2>
              <p className="mt-0.5 text-sm text-[var(--text)]">
                The following games are strictly prohibited and barred from auction allocation:{" "}
                <strong className="font-bold text-[var(--primary)]">{prohibitedGames.join(" · ")}</strong>.
              </p>
            </div>
          </div>
          <Button to="/about#auction" tone="ink" size="sm" className="shrink-0">
            Auction Eligibility
          </Button>
        </div>

        {/* Search + 25 Approved Game Categories */}
        <div className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm ring-1 ring-[var(--border)] sm:p-6">
          <div className="relative max-w-md">
            <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Scary House, AR & VR, Archery, Darts…"
              className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-10 pr-4 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <h3 className="mt-6 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
            All 25 Official Approved Game Categories
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {gameCats.map((g) => {
              const active = selectedCat === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedCat(active ? "all" : g.id)}
                  className={`flex items-center gap-2 rounded-2xl border p-3 text-left text-xs font-bold transition ${
                    active
                      ? "border-[var(--primary)] bg-[var(--primary)] text-white shadow-md"
                      : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)]/30 hover:bg-[var(--surface)]"
                  }`}
                >
                  <span className={`grid size-6 shrink-0 place-items-center rounded-lg text-[11px] font-extrabold ${active ? "bg-white/20 text-white" : "bg-[var(--primary)]/15 text-[var(--primary)]"}`}>
                    {g.officialNumber}
                  </span>
                  <span className="leading-tight">{g.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between">
          <h2 className="display-bold text-2xl text-[var(--text)] sm:text-3xl">
            Allocated Game Stalls ({allocatedGames.length})
          </h2>
          <Button to="/map?zone=games" tone="mustard" size="sm" icon="map">
            Games Zone on Map
          </Button>
        </div>

        {allocatedGames.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon="sparkle"
              title="Game Stall Allocations Pending Auction"
              body="All 25 approved game categories are live and selectable for Admin allocation after the 16–17 December 2026 Abdul Kalam Bhavan auction. Confirmed game stalls and charges will appear here immediately once published."
              action={<Button to="/about#auction" tone="tomato">View Auction Guidelines</Button>}
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {allocatedGames.map((st, i) => (
              <StallCard key={st.id} stall={st} delay={Math.min(i * 40, 200)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
