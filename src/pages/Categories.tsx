import { useState } from "react";
import { officialFoodCategories, officialGameCategories, prohibitedGames, stalls } from "@/data";
import { Link } from "@/lib/router";
import { Icon } from "@/components/ui/Icon";
import { Button, Chip, PageHeader, SampleNotice } from "@/components/ui/primitives";

export default function Categories() {
  const [tab, setTab] = useState<"all" | "food" | "games">("all");
  const foodCats = officialFoodCategories();
  const gameCats = officialGameCategories();

  const countForCategory = (catId: string, catName: string) =>
    stalls.filter(
      (s) =>
        s.allocationStatus === "confirmed" &&
        (s.subcategoryId === catId ||
          s.categoryIds.includes(catId) ||
          s.name.toLowerCase().includes(catName.split(" ")[0].toLowerCase())),
    ).length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow="Official Auction Categories"
        title={
          <>
            45 FOOD &amp; <span className="text-[var(--gold)]">25 GAME</span> CATEGORIES
          </>
        }
      >
        Complete official proposed categories from the COLOURS 2027 Fete Food &amp; Game Stall Auction documents at Aditya University.
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Chip active={tab === "all"} onClick={() => setTab("all")}>
              All ({foodCats.length + gameCats.length})
            </Chip>
            <Chip active={tab === "food"} tone="tomato" onClick={() => setTab("food")}>
              Food Stalls ({foodCats.length})
            </Chip>
            <Chip active={tab === "games"} tone="mustard" onClick={() => setTab("games")}>
              Game Stalls ({gameCats.length})
            </Chip>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button to="/food" tone="tomato" size="sm">
              Browse Food Stalls
            </Button>
            <Button to="/games" tone="ink" size="sm">
              Browse Game Stalls
            </Button>
          </div>
        </div>

        {(tab === "all" || tab === "food") && (
          <div className="mb-12">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="eyebrow text-[var(--primary)]">Fete – Food Stalls</p>
                <h2 className="display-bold text-2xl text-[var(--text)] sm:text-3xl">45 Official Food Categories</h2>
              </div>
              <Link to="/food" className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] hover:underline">
                View Food Stalls →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {foodCats.map((c) => {
                const count = countForCategory(c.id, c.name);
                return (
                  <Link
                    key={c.id}
                    to={`/stalls?cat=${c.id}`}
                    className="group flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--primary)]"
                  >
                    <img src={c.image} alt={c.name} loading="lazy" className="size-12 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--orange)]">
                        Food #{c.officialNumber}
                      </p>
                      <h3 className="truncate font-display text-sm uppercase text-[var(--text)] group-hover:text-[var(--primary)]">
                        {c.name}
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {count > 0 ? `${count} allocated` : "Proposed category"}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {(tab === "all" || tab === "games") && (
          <div>
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="eyebrow text-[var(--primary)]">Fete – Game Stalls</p>
                <h2 className="display-bold text-2xl text-[var(--text)] sm:text-3xl">25 Approved Game Categories</h2>
              </div>
              <Link to="/games" className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] hover:underline">
                View Game Stalls →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {gameCats.map((c) => (
                <Link
                  key={c.id}
                  to={`/games`}
                  className="group flex items-center gap-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--surface)] p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-[var(--primary)]"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary)]/12 font-display text-base text-[var(--primary)]">
                    {c.officialNumber}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">Approved Game</p>
                    <h3 className="truncate font-display text-sm uppercase text-[var(--text)]">{c.name}</h3>
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/8 p-4 text-sm">
              <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-[var(--primary)]" />
              <p className="text-[var(--text)]">
                <strong className="text-[var(--primary)]">Prohibited Games (Excluded):</strong>{" "}
                {prohibitedGames.join(", ")} are barred under COLOURS 2027 auction rules and cannot be selected or allocated.
              </p>
            </div>
          </div>
        )}

        <SampleNotice className="mt-8" />
      </section>
    </div>
  );
}
