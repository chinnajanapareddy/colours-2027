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
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader
        eyebrow="Official Auction Categories"
        title={
          <>
            45 FOOD &amp; <span className="text-[#F5B82E]">25 GAME</span> CATEGORIES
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
                <p className="eyebrow text-[#D94332]">Fete – Food Stalls</p>
                <h2 className="display-bold text-2xl text-[#241A16] sm:text-3xl">45 Official Food Categories</h2>
              </div>
              <Link to="/food" className="text-xs font-bold uppercase tracking-wider text-[#9E2424] hover:underline">
                View Food Stalls →
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {foodCats.map((c) => {
                const count = countForCategory(c.id, c.name);
                return (
                  <Link
                    key={c.id}
                    to={`/stalls?cat=${c.id}`}
                    className="group flex items-center gap-3 rounded-2xl border border-[#241A16]/10 bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#F28C28]"
                  >
                    <img src={c.image} alt={c.name} loading="lazy" className="size-12 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#F28C28]">
                        Food #{c.officialNumber}
                      </p>
                      <h3 className="truncate font-display text-sm uppercase text-[#241A16] group-hover:text-[#9E2424]">
                        {c.name}
                      </h3>
                      <p className="text-[11px] text-[#78665A]">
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
                <p className="eyebrow text-[#7C3AED]">Fete – Game Stalls</p>
                <h2 className="display-bold text-2xl text-[#241A16] sm:text-3xl">25 Approved Game Categories</h2>
              </div>
              <Link to="/games" className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] hover:underline">
                View Game Stalls →
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
              {gameCats.map((c) => (
                <Link
                  key={c.id}
                  to={`/games`}
                  className="group flex items-center gap-3 rounded-2xl border border-[#7C3AED]/15 bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#7C3AED]"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#7C3AED]/12 font-display text-base text-[#7C3AED]">
                    {c.officialNumber}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED]">Approved Game</p>
                    <h3 className="truncate font-display text-sm uppercase text-[#241A16]">{c.name}</h3>
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#9E2424]/25 bg-[#9E2424]/8 p-4 text-sm">
              <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-[#9E2424]" />
              <p className="text-[#241A16]">
                <strong className="text-[#9E2424]">Prohibited Games (Excluded):</strong>{" "}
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
