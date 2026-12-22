import { useMemo } from "react";
import { useLocation, setQuery, Link } from "@/lib/router";
import { menuItems, offers, stalls } from "@/data";
import { useFavourites } from "@/lib/favourites";
import { DishCard, OfferCard, StallCard } from "@/components/cards";
import { Button, EmptyState } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

type SavedView = "stalls" | "dishes" | "offers";

const VIEWS: { id: SavedView; label: string }[] = [
  { id: "stalls", label: "Stalls" },
  { id: "dishes", label: "Dishes" },
  { id: "offers", label: "Offers" },
];

export default function FavoritesPage() {
  const { query } = useLocation();
  const savedIds = useFavourites();
  const requestedView = query.get("view");
  const view: SavedView = requestedView === "dishes" || requestedView === "offers" ? requestedView : "stalls";

  const savedStalls = useMemo(
    () => stalls.filter((stall) => savedIds.includes(`stall:${stall.id}`)),
    [savedIds],
  );
  const savedDishes = useMemo(
    () => menuItems.filter((item) => savedIds.includes(`dish:${item.id}`)),
    [savedIds],
  );
  const savedOffers = useMemo(
    () => offers.filter((offer) => savedIds.includes(`offer:${offer.id}`)),
    [savedIds],
  );

  const counts: Record<SavedView, number> = {
    stalls: savedStalls.length,
    dishes: savedDishes.length,
    offers: savedOffers.length,
  };
  const isEmpty = counts[view] === 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-nav text-[var(--text)] lg:pb-10">
      <section className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="wrap py-6 sm:py-9">
          <p className="eyebrow text-[var(--primary)]">YOUR FESTIVAL COLLECTION</p>
          <h1 className="mt-1 font-serif text-3xl font-bold sm:text-4xl">My Favourites</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">Saved on this device for your next festival visit.</p>
        </div>
      </section>

      <section className="wrap py-5 sm:py-7">
        <div role="tablist" aria-label="Favourite type" className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={view === item.id}
              onClick={() => setQuery({ view: item.id === "stalls" ? null : item.id })}
              className={cn(
                "min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
                view === item.id
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
              )}
            >
              {item.label} ({counts[item.id]})
            </button>
          ))}
        </div>

        {isEmpty ? (
          <EmptyState
            icon="heart"
            title={`No saved ${view} yet`}
            body={view === "offers" ? "Save an offer from the offers page to keep it here." : "Tap the heart on a stall or dish to add it to your favourites."}
            action={<Button to={view === "offers" ? "/offers" : "/stalls"} tone="tomato">{view === "offers" ? "Browse Offers" : "Discover Food"}</Button>}
          />
        ) : view === "stalls" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {savedStalls.map((stall, index) => <StallCard key={stall.id} stall={stall} delay={index * 0.035} />)}
          </div>
        ) : view === "dishes" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {savedDishes.map((item, index) => <DishCard key={item.id} item={item} delay={index * 0.035} />)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {savedOffers.map((offer, index) => <OfferCard key={offer.id} offer={offer} delay={index * 0.035} />)}
          </div>
        )}

        <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
          Favourites are stored locally in this browser. <Link to="/profile" className="font-semibold text-[var(--primary)] underline-offset-2 hover:underline">Profile settings</Link>
        </p>
      </section>
    </div>
  );
}
