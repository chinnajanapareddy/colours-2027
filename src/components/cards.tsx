import { AnimatePresence, motion } from "framer-motion";
import { favouritesStore, useFavourites } from "@/lib/favourites";
import {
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
import { BlurCrossfadeIcon, ConfirmActionButton, useConfirmPulse } from "./ui/motion";
import { toast } from "./ui/toast";

/* ───────── Stall card (Warm Vibrant Street-Food Discovery) ───────── */
export function StallCard({ stall, className, delay = 0 }: { stall: Stall; className?: string; delay?: number }) {
  const cat = categoryById(stall.subcategoryId || stall.categoryIds[0]);
  const offerCount = offersForStall(stall.id).length;
  const from = minPrice(stall.id);
  const diets = stallDiets(stall.id);
  const isPending = stall.allocationStatus === "pending_allocation" || stall.status === "pending";
  const isGame = stall.mainCategory === "games";

  return (
    <article
      style={{ animationDelay: `${delay}ms` }}
      className={cn("card-fest lift animate-rise group flex flex-col overflow-hidden", isPending && "opacity-90", className)}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--surface-2)]">
        <Link to={`/stalls/${stall.id}`} aria-label={`Open ${stall.name}`} className="block size-full">
          <img
            src={stall.image}
            alt={stall.name}
            loading="lazy"
            decoding="async"
            className={cn("size-full object-cover transition-transform duration-700 group-hover:scale-105", isPending && "grayscale-[35%]")}
          />
          <span className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#241914]/65 to-transparent" />
        </Link>

        <span className="glass-chip absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold">
          Stall #{stallNumber(stall)}
        </span>

        {!isPending && <FavouriteButton id={`stall:${stall.id}`} label={stall.name} className="absolute right-3 top-3" />}

        {isPending ? (
          <span className="glass-chip absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.68rem] font-bold text-[var(--text-muted)]">
            Pending Allocation
          </span>
        ) : stall.allocationStatus === "confirmed" ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--success)] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
            <Icon name="check" size={11} /> Confirmed
          </span>
        ) : isGame ? (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--gold)] px-2.5 py-1 text-[0.68rem] font-bold text-[#241914] shadow">
            Game Stall
          </span>
        ) : (
          offerCount > 0 && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-[var(--primary)] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
              <Icon name="tag" size={11} /> {offerCount} offer{offerCount > 1 ? "s" : ""}
            </span>
          )
        )}
        {stall.popular && !isPending && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-[var(--orange)] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
            <Icon name="flame" size={11} /> Popular
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={cn("text-[0.68rem] font-bold uppercase tracking-wider", isPending ? "text-[var(--text-muted)]" : isGame ? "text-[var(--gold)]" : "text-[var(--orange)]")}>
            {isPending ? "Auction Pending" : isGame ? cat?.name ?? "Game Arena" : cat?.name ?? "Street Kitchen"}
          </span>
          <span className="flex items-center gap-1.5">
            {diets.map((d) => (
              <DietMark key={d} diet={d} />
            ))}
          </span>
        </div>

        <h3 className="font-serif text-xl font-bold leading-snug text-[var(--text)]">
          <Link to={`/stalls/${stall.id}`} className="transition hover:text-[var(--primary)]">
            {stall.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">{stall.tagline}</p>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
          <div>
            {isPending ? (
              <span className="text-xs font-semibold text-[var(--text-muted)]">Awaiting allocation</span>
            ) : from !== null ? (
              <p className="text-sm font-bold text-[var(--text)]">
                <span className="text-xs font-medium text-[var(--text-muted)]">{isGame ? "Entry " : "From "}</span>
                <span className="text-base text-[var(--primary)]">{rupee(from)}</span>
              </p>
            ) : isGame ? (
              <span className="text-xs font-semibold text-[var(--text-muted)]">Entry fee on arrival</span>
            ) : null}
          </div>
          <DataTag />
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <Button to={`/stalls/${stall.id}`} tone={isGame ? "gold" : "burgundy"} size="sm">
            {isPending ? "View Slot" : isGame ? "Game Info" : "View Menu"}
          </Button>
          <Button to="/map" tone="cream" size="sm" icon="map">
            Festival Map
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
  const { confirmed, trigger } = useConfirmPulse(1800);
  if (!stall) return null;
  const offer = dishOffer(item);
  const photo = item.image || stall.image;

  return (
    <article style={{ animationDelay: `${delay}ms` }} className="card-fest lift animate-rise group flex flex-col overflow-hidden">
      <Link to={`/stalls/${stall.id}?dish=${encodeURIComponent(item.id)}`} className="relative block aspect-[16/10] overflow-hidden bg-[var(--surface-2)]" aria-label={`${item.name} at ${stall.name}`}>
        <img src={photo} alt={item.name} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <span className="glass-chip absolute left-3 top-3 rounded-full px-2.5 py-1 shadow-sm">
          <DietMark diet={item.diet} withLabel />
        </span>
        {offer && (
          <span className="absolute right-3 top-3 rounded-full bg-[var(--primary)] px-2.5 py-1 text-[0.68rem] font-bold text-white shadow">
            {offer.type}
          </span>
        )}
        {!item.available && (
          <span className="absolute bottom-3 left-3 rounded-full bg-[#241914]/90 px-2.5 py-1 text-[0.68rem] font-bold text-[var(--gold)]">
            Sold out
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[0.68rem] font-bold uppercase tracking-wider text-[var(--orange)]">
            {item.section}
          </span>
          <div className="flex items-center gap-1.5">
            <FavouriteButton id={`dish:${item.id}`} label={item.name} />
            <DataTag />
          </div>
        </div>

        <div className="flex items-start justify-between gap-3">
          <h3 className="font-serif text-lg font-bold leading-snug text-[var(--text)]">{item.name}</h3>
          <div className="shrink-0 text-right">
            <p className="text-lg font-extrabold text-[var(--primary)]">{rupee(item.price)}</p>
            {offer && <p className="text-[0.7rem] font-bold text-[var(--success)]">Offer {rupee(offer.offerPrice)}</p>}
          </div>
        </div>

        <p className="mt-1.5 text-sm text-[var(--text-muted)]">{item.description}</p>

        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
          <Icon name="store" size={14} className="text-[var(--orange)]" />
          <span className="font-bold text-[var(--text)]">{stall.name}</span>
          <span>· Stall {stallNumber(stall)}</span>
        </p>

        <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
          <Button to={`/stalls/${stall.id}?dish=${encodeURIComponent(item.id)}`} tone="burgundy" size="sm">
            Menu
          </Button>
          <Button to="/map" tone="cream" size="sm" icon="map">
            Map
          </Button>
          <motion.button
            type="button"
            disabled={!item.available}
            whileTap={{ scale: 0.92 }}
            animate={confirmed ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={{ duration: 0.2 }}
            aria-label={confirmed ? `${item.name} added to my plan` : `Add ${item.name} to my plan`}
            onClick={() => {
              trigger();
              addDishToPlan(item);
            }}
            className={cn(
              "tap grid size-11 place-items-center rounded-xl shadow-sm transition-colors duration-200 disabled:opacity-40",
              confirmed
                ? "bg-[var(--success)] text-white"
                : "bg-[var(--gold)] text-[#241914] hover:brightness-105",
            )}
          >
            <BlurCrossfadeIcon
              stateKey={confirmed ? "added" : "add"}
              name={confirmed ? "check" : "plus"}
              size={18}
            />
          </motion.button>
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
      <div className="relative w-[38%] shrink-0 overflow-hidden bg-[var(--primary)] sm:aspect-[16/9] sm:w-auto">
        <img src={offer.image} alt={offer.title} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <span className="absolute left-3 top-3 rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-extrabold text-[#241914] shadow-md">
          {pct}% OFF
        </span>
        <FavouriteButton id={`offer:${offer.id}`} label={offer.title} className="absolute right-2.5 top-2.5" />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="self-start rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[0.68rem] font-bold uppercase tracking-wider text-[var(--primary)]">
          {offer.type}
        </span>
        <h3 className="mt-2 font-serif text-lg font-bold leading-snug text-[var(--text)] sm:text-xl">{offer.title}</h3>
        <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
          at{" "}
          <Link to={`/stalls/${stall.id}`} className="font-bold text-[var(--primary)] underline decoration-[var(--gold)] underline-offset-2">
            {stall.name}
          </Link>{" "}
          · Stall {stallNumber(stall)}
        </p>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{offer.description}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-[var(--border)] pt-3.5">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-[var(--primary)]">{rupee(offer.offerPrice)}</span>
            <span className="text-xs text-[var(--text-muted)] line-through">{rupee(offer.originalPrice)}</span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
              <Icon name="calendar" size={12} /> {formatOfferDates(offer)}
            </span>
            <DataTag />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <ConfirmActionButton
            idleLabel="Add Offer to Plan"
            confirmedLabel="Added"
            onAction={() => {
              planStore.addItem({
                activity: "Special Offer",
                stallId: offer.stallId,
                dishName: offer.title,
                costPerPerson: offer.offerPrice,
                durationMin: 30,
              });
              toast(`${offer.title} added to My Plan`);
            }}
            className="flex-1"
          />
          <Button to={`/stalls/${stall.id}`} tone="cream" size="sm">
            Stall
          </Button>
        </div>
      </div>
    </article>
  );
}

/* ───────── Category tile ───────── */
export function CategoryTile({ category, index = 0, size = "md" }: { category: Category; index?: number; size?: "md" | "lg" }) {
  const count = stalls.filter((s) => s.categoryIds.includes(category.id)).length;
  return (
    <Link
      to={`/stalls?cat=${category.id}`}
      style={{ animationDelay: `${index * 50}ms` }}
      className={cn(
        "lift tap animate-rise group relative isolate flex overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-2)] shadow-[var(--shadow-card)]",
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
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-[#241914]/90 via-[#7A162E]/20 to-transparent" />
      <span className="glass-chip absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[0.66rem] font-bold shadow">
        {count} stall{count > 1 ? "s" : ""}
      </span>
      <span className="mt-auto p-4 text-white">
        <span className="block font-serif text-xl font-bold leading-none">{category.short}</span>
        {size === "lg" && <span className="mt-1 block text-xs text-white/85">{category.blurb}</span>}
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
        "grid size-11 place-items-center rounded-full border backdrop-blur-md transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
        loved
          ? "border-[var(--primary)] bg-[var(--primary)] text-white shadow-md"
          : "border-white/50 bg-[#241914]/55 text-white hover:bg-[#241914]/80",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.svg
          key={loved ? "loved" : "idle"}
          viewBox="0 0 24 24"
          className="size-4.5"
          fill={loved ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={2.2}
          initial={{ opacity: 0, scale: 0.72, filter: "blur(3px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.72, filter: "blur(3px)" }}
          transition={{ duration: 0.16 }}
        >
          <path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11Z" strokeLinecap="round" strokeLinejoin="round" />
        </motion.svg>
      </AnimatePresence>
    </motion.button>
  );
}

export { categories };
