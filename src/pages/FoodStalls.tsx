import { useMemo, useState } from "react";
import {
  confirmedStalls,
  officialFoodCategories,
  pendingStalls,
  rupee,
  stallMatches,
  stalls,
  type Diet,
} from "@/data";
import { StallCard } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { Button, Chip, EmptyState, PageHeader, SampleNotice } from "@/components/ui/primitives";
import { menuForStall, minPrice, offersForStall } from "@/data";

export default function FoodStalls() {
  const [q, setQ] = useState("");
  const [selectedCat, setSelectedCat] = useState("all");
  const [diet, setDiet] = useState<"all" | Diet>("all");
  const [showPending, setShowPending] = useState(false);

  const foodCats = officialFoodCategories();
  const confirmedFood = useMemo(
    () =>
      confirmedStalls().filter((s) => s.mainCategory === "food" || s.mainCategory === undefined),
    [],
  );
  const pendingSlots = useMemo(() => pendingStalls().slice(0, 24), []);

  const filtered = useMemo(() => {
    return confirmedFood.filter((s) => {
      if (!stallMatches(s, q)) return false;
      if (selectedCat !== "all") {
        const catObj = foodCats.find((c) => c.id === selectedCat);
        const matchBySlug = s.subcategoryId === selectedCat || s.categoryIds.includes(selectedCat);
        const matchByName = catObj
          ? `${s.name} ${s.tagline} ${s.categoryIds.join(" ")}`.toLowerCase().includes(catObj.name.split(" ")[0].toLowerCase())
          : false;
        if (!matchBySlug && !matchByName) return false;
      }
      if (diet !== "all" && !menuForStall(s.id).some((m) => m.diet === diet)) return false;
      return true;
    });
  }, [confirmedFood, q, selectedCat, diet, foodCats]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow="Fete – Food Stalls"
        title={
          <>
            45 FOOD <span className="text-[var(--gold)]">CATEGORIES</span> &amp; STALLS
          </>
        }
      >
        Browse confirmed food kitchens and explore all 45 proposed food categories from the official COLOURS 2027 food auction.
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        <div className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search biryani, dosa, momos, chai, stall #027…"
                className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-10 pr-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:border-[#D94332] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(["all", "veg", "nonveg", "egg"] as const).map((d) => (
                <Chip key={d} active={diet === d} onClick={() => setDiet(d)}>
                  {d === "all" ? "All Diets" : d === "veg" ? "Veg" : d === "egg" ? "Egg" : "Non-veg"}
                </Chip>
              ))}
              <Chip active={showPending} tone="mustard" onClick={() => setShowPending((v) => !v)}>
                {showPending ? "Hide Pending Slots" : `Pending Slots (${pendingStalls().length})`}
              </Chip>
            </div>
          </div>

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              45 Official Food Auction Categories (Click to Filter)
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCat("all")}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  selectedCat === "all" ? "bg-[var(--primary)] text-white" : "bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--gold)]/40"
                }`}
              >
                All Categories ({confirmedFood.length} Confirmed Stalls)
              </button>
              {foodCats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCat(c.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    selectedCat === c.id ? "bg-[var(--primary)] text-white" : "bg-[var(--bg)] text-[var(--text)]/85 hover:bg-[#F28C28]/25"
                  }`}
                >
                  {c.officialNumber}. {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between gap-3">
          <h2 className="display-bold text-2xl text-[var(--text)] sm:text-3xl">
            {selectedCat === "all"
              ? `Confirmed Food Stalls (${filtered.length})`
              : `${foodCats.find((c) => c.id === selectedCat)?.name ?? "Category"} (${filtered.length} Allocated)`}
          </h2>
          <Button to="/map?zone=food" tone="mustard" size="sm" icon="map">
            Food Map View
          </Button>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon="fork"
              title="Awaiting Auction Allocation"
              body="No confirmed stall is currently assigned to this proposed food category yet. Auction winners will be updated here once verified."
              action={
                <Button onClick={() => { setSelectedCat("all"); setQ(""); setDiet("all"); }} tone="tomato">
                  Show All Food Stalls
                </Button>
              }
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((st, idx) => (
              <StallCard key={st.id} stall={st} delay={Math.min(idx * 40, 240)} />
            ))}
          </div>
        )}

        {showPending && (
          <div className="mt-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h3 className="font-display text-xl uppercase text-[var(--text)]">
              Pending Allocation Slots ({pendingStalls().length} of {stalls.length} Total Stalls)
            </h3>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Showing first 24 pending auction slots. Admins allocate confirmed categories, stall names, and photos after the 16–17 Dec 2026 auction.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {pendingSlots.map((p) => (
                <div key={p.id} className="rounded-2xl bg-[var(--bg)] p-3 text-center">
                  <p className="font-display text-lg text-[var(--primary)]">#{p.stallNumber}</p>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">Pending</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--primary)] p-5 text-white">
          <p className="text-sm text-[#FFF6DE]/90">
            Active Food Offers: <strong>{confirmedFood.filter((s) => offersForStall(s.id).length > 0).length}</strong> kitchens · Starting from{" "}
            <strong>{rupee(Math.min(...confirmedFood.map((s) => minPrice(s.id) ?? 999)))}</strong>
          </p>
          <Button to="/about#auction" tone="mustard" size="sm">
            Auction Rules &amp; Deposit Info
          </Button>
        </div>

        <SampleNotice className="mt-6" />
      </section>
    </div>
  );
}
