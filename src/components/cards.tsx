import { useState } from "react";
import { motion } from "framer-motion";
import { favouritesStore, useFavourites } from "@/lib/favourites";
import {
  CATEGORY_COLOURS,
  categories,
  categoryById,
  discountPct,
  formatOfferDates,
  minPrice,
  offersForStall,
  rupee,
  stallById,
  stallDiets,
  stallNumber,
  stalls,
  type Category,
  type MenuItem,
  type Offer,
  type Stall,
} from "@/data";
import { cn } from "@/utils/cn";
import { Link } from "@/lib/router";
import { planStore } from "@/lib/plan";
import { Button, DataTag, DietMark } from "./ui/primitives";
import { Icon } from "./ui/Icon";
import { toast } from "./ui/toast";

/* ───────── Stall card (Warm Vibrant Street-Food Discovery) ───────── */
export function StallCard({ stall, className, delay = 0 }: { stall: Stall; className?: string; delay?: number }) {
  const cat = categoryById(stall.subcategoryId || stall.categoryIds[0]);
  const offerCount = offersForStall(stall.id).length;
  const from = minPrice(stall.id);
  const diets = stallDiets(stall.id);
  const [saved, setSaved] = useState(false);
  const isPending = stall.allocationStatus === "pending_allocation" || stall.status === "pending";
  const isGame = stall.mainCategory === "games";

  return (
    <article
      style={{ animationDelay: `${delay}ms` }}
      className={cn("card-fest lift animate-rise group flex flex-col overflow-hidden", isPending && "opacity-90", className)}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#641919]">
        <Link to={`/stalls/${stall.id}`} aria-label={`Open ${stall.name}`} className="block size-full">
          <img
            src={stall.image}
            alt={stall.name}
            loading="lazy"
            decoding="async"
            className={cn("size-full object-cover transition-transform duration-700 group-hover:scale-105", isPending && "grayscale-[35%]")}
          />
          <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#241A16]/75 to-transparent" />
        </Link>

        <span className="absolute left-3 top-3 rounded-xl bg-[#241A16]/85 px-2.5 py-1 text-xs font-bold text-[#FFF6DE] backdrop-blur-sm">
          Stall #{stallNumber(stall)}
        </span>

        {!isPending && (
          <button
            type="button"
            onClick={() => {
              setSaved((v) => !v);
              toast(saved ? `Removed ${stall.name}` : `Saved ${stall.name}`);
            }}
            aria-label={`Save ${stall.name}`}
            className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white/90 text-[#241A16] shadow-sm transition hover:bg-[#F5B82E]"
          >
            <Icon name="heart" size={16} className={saved ? "fill-[#D94332] text-[#D94332]" : ""} />
          </button>
        )}

        {isPending ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#241A16]/85 px-2.5 py-1 text-[0.68rem] font-bold text-[#F5B82E] shadow">
            Pending Allocation
          </span>
        ) : isGame ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#7C3AED] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
            Game Stall
          </span>
        ) : (
          offerCount > 0 && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#D94332] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
              <Icon name="tag" size={11} /> {offerCount} offer{offerCount > 1 ? "s" : ""}
            </span>
          )
        )}
        {stall.popular && !isPending && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#F5B82E] px-2.5 py-1 text-[0.68rem] font-bold text-[#241A16] shadow">
            <Icon name="flame" size={11} /> Popular
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={cn("text-[0.68rem] font-bold uppercase tracking-wider", isGame ? "text-[#7C3AED]" : isPending ? "text-[#78665A]" : "text-[#F28C28]")}>
            {isPending ? "Auction Pending" : isGame ? cat?.name ?? "Game Arena" : cat?.name ?? "Street Kitchen"}
          </span>
          <span className="flex items-center gap-1.5">
            {diets.map((d) => (
              <DietMark key={d} diet={d} />
            ))}
          </span>
        </div>

        <h3 className="font-display text-xl uppercase leading-snug text-[#241A16]">
          <Link to={`/stalls/${stall.id}`} className="transition hover:text-[#9E2424]">
            {stall.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-[#78665A]">{stall.tagline}</p>

        <div className="mt-4 flex items-center justify-between border-t border-[#241A16]/10 pt-3">
          <div>
            {isPending ? (
              <span className="text-xs font-semibold text-[#78665A]">Awaiting allocation</span>
            ) : from !== null ? (
              <p className="text-sm font-bold text-[#241A16]">
                <span className="text-xs font-medium text-[#78665A]">{isGame ? "Entry " : "From "}</span>
                <span className="text-base text-[#9E2424]">{rupee(from)}</span>
              </p>
            ) : isGame ? (
              <span className="text-xs font-semibold text-[#78665A]">Entry fee on arrival</span>
            ) : null}
          </div>
          <DataTag />
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Button to={`/stalls/${stall.id}`} tone={isGame ? "ink" : "tomato"} size="sm">
            {isPending ? "View Slot" : isGame ? "Game Info" : "View Menu"}
          </Button>
          <Button to={`/map?stall=${stall.id}`} tone="cream" size="sm" icon="pin">
            Find on Map
          </Button>
        </div>
      </div>
    </article>
  );
}

/* ───────── Dish card (Circular-Top Reference Card + Full Food Discovery) ───────── */
export function dishOffer(item: MenuItem): Offer | undefined {
  const n = item.name.toLowerCase();
  return offersForStall(item.stallId).find((o) => `${o.title} ${o.description}`.toLowerCase().includes(n));
}

export function DishCard({ item, delay = 0 }: { item: MenuItem; delay?: number }) {
  const stall = stallById(item.stallId);
  if (!stall) return null;
  const offer = dishOffer(item);
  const photo = item.image || stall.image;

  return (
    <article style={{ animationDelay: `${delay}ms` }} className="card-fest lift animate-rise group flex flex-col overflow-hidden">
      <Link to={`/stalls/${stall.id}`} className="relative block aspect-[16/10] overflow-hidden bg-[#641919]" aria-label={`${item.name} at ${stall.name}`}>
        <img src={photo} alt={item.name} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[#241A16] shadow-sm">
          <DietMark diet={item.diet} withLabel />
        </span>
        {offer && (
          <span className="absolute right-3 top-3 rounded-full bg-[#D94332] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
            {offer.type}
          </span>
        )}
        {!item.available && (
          <span className="absolute bottom-3 left-3 rounded-full bg-[#241A16]/90 px-2.5 py-1 text-[0.68rem] font-bold text-[#F5B82E]">
            Sold out
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[0.68rem] font-bold uppercase tracking-wider text-[#FF8A25]">
            {item.section}
          </span>
          <div className="flex items-center gap-1.5">
            <FavouriteButton id={`dish:${item.id}`} label={item.name} />
            <DataTag />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg uppercase leading-snug text-[#241A16]">{item.name}</h3>
          <div className="shrink-0 text-right">
            <p className="text-lg font-extrabold text-[#9E2424]">{rupee(item.price)}</p>
            {offer && <p className="text-[0.7rem] font-bold text-[#D94332]">Offer {rupee(offer.offerPrice)}</p>}
          </div>
        </div>

        <p className="mt-1.5 text-sm text-[#78665A]">{item.description}</p>

        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#78665A]">
          <Icon name="store" size={14} className="text-[#F28C28]" />
          <span className="font-bold text-[#241A16]">{stall.name}</span>
          <span>· Stall {stallNumber(stall)}</span>
        </p>

        <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
          <Button to={`/stalls/${stall.id}`} tone="tomato" size="sm">
            Menu
          </Button>
          <Button to={`/map?stall=${stall.id}`} tone="cream" size="sm" icon="pin">
            Map
          </Button>
          <button
            type="button"
            disabled={!item.available}
            aria-label={`Add ${item.name} to my plan`}
            onClick={() => addDishToPlan(item)}
            className="tap grid size-10 place-items-center rounded-xl bg-[#F5B82E] text-[#241A16] shadow-sm transition hover:bg-[#e7aa20] disabled:opacity-40"
          >
            <Icon name="plus" size={17} stroke={2.6} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function addDishToPlan(item: MenuItem) {
  planStore.addItem({
    activity: item.section === "Desserts" || item.section === "Kulfi" ? "Treat time" : "Eat",
    stallId: item.stallId,
    dishName: item.name,
    costPerPerson: item.price,
    durationMin: 30,
  });
  toast(`${item.name} added to My Plan`);
}

/* ───────── Offer card ───────── */
export function OfferCard({ offer, delay = 0 }: { offer: Offer; delay?: number }) {
  const stall = stallById(offer.stallId);
  if (!stall) return null;
  const pct = discountPct(offer);
  return (
    <article style={{ animationDelay: `${delay}ms` }} className="card-fest lift animate-rise group relative flex overflow-hidden sm:flex-col">
      <div className="relative w-[38%] shrink-0 overflow-hidden bg-[#65152D] sm:aspect-[16/9] sm:w-auto">
        <img src={offer.image} alt={offer.title} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-[#FFC928] px-3 py-1 text-xs font-extrabold text-[#17151B] shadow-md">
          {pct}% OFF
        </span>
        <FavouriteButton id={`offer:${offer.id}`} label={offer.title} className="absolute right-2.5 top-2.5" />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="self-start rounded-full bg-[#F28C28]/15 px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wider text-[#D94332]">
          {offer.type}
        </span>
        <h3 className="mt-2 font-display text-lg uppercase leading-snug text-[#241A16] sm:text-xl">{offer.title}</h3>
        <p className="mt-1 text-xs font-medium text-[#78665A]">
          at{" "}
          <Link to={`/stalls/${stall.id}`} className="font-bold text-[#9E2424] underline decoration-[#F28C28] underline-offset-2">
            {stall.name}
          </Link>{" "}
          · Stall {stallNumber(stall)}
        </p>
        <p className="mt-2 text-sm text-[#78665A]">{offer.description}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-[#241A16]/10 pt-3.5">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl text-[#9E2424]">{rupee(offer.offerPrice)}</span>
            <span className="text-xs text-[#78665A] line-through">{rupee(offer.originalPrice)}</span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="flex items-center gap-1 text-xs font-semibold text-[#78665A]">
              <Icon name="calendar" size={12} /> {formatOfferDates(offer)}
            </span>
            <DataTag />
          </div>
        </div>
      </div>
    </article>
  );
}

/* ───────── Category tile ───────── */
export function CategoryTile({ category, index = 0, size = "md" }: { category: Category; index?: number; size?: "md" | "lg" }) {
  const count = stalls.filter((s) => s.categoryIds.includes(category.id)).length;
  const col = CATEGORY_COLOURS[category.id];
  return (
    <Link
      to={`/stalls?cat=${category.id}`}
      style={{ animationDelay: `${index * 50}ms` }}
      className={cn(
        "lift tap animate-rise group relative isolate flex overflow-hidden rounded-3xl bg-[#641919] shadow-[0_14px_30px_-12px_rgba(100,25,25,0.32)]",
        size === "lg" ? "aspect-[4/3] sm:aspect-[5/4]" : "aspect-[4/3]",
      )}
    >
      <img
        src={category.image}
        alt={category.name}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 group-hover:scale-110"
      />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-[#241A16]/90 via-[#641919]/25 to-transparent" />
      <span
        className="absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[0.66rem] font-bold shadow"
        style={{ background: col?.hex ?? "#F5B82E", color: col?.fg.includes("text-white") ? "#ffffff" : "#241A16" }}
      >
        {count} stall{count > 1 ? "s" : ""}
      </span>
      <span className="mt-auto p-4 text-white">
        <span className="block font-display text-xl uppercase leading-none">{category.short}</span>
        {size === "lg" && <span className="mt-1 block text-xs text-[#FFF6DE]/85">{category.blurb}</span>}
      </span>
    </Link>
  );
}

export function FavouriteButton({
  id,
  label,
  className,
}: {
  id: string;
  label: string;
  className?: string;
}) {
  const favs = useFavourites();
  const loved = favs.includes(id);

  return (
    <motion.button
      type="button"
      aria-label={loved ? `Remove ${label} from favourites` : `Save ${label} to favourites`}
      aria-pressed={loved}
      whileTap={{ scale: 0.85 }}
      animate={{ scale: loved ? [1, 1.35, 0.92, 1] : 1 }}
      transition={{ duration: 0.3 }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        favouritesStore.toggle(id, label);
      }}
      className={cn(
        "grid size-8 place-items-center rounded-full border backdrop-blur-md transition",
        loved
          ? "border-[#F0449B] bg-[#F0449B] text-white shadow-[0_6px_14px_-4px_rgba(240,68,155,0.7)]"
          : "border-white/50 bg-[#17151B]/55 text-white hover:bg-[#17151B]/80",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill={loved ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2.2}>
        <path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11Z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </motion.button>
  );
}

export { categories };
