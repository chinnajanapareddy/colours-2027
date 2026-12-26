import { MapPinIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { useApp } from "@/lib/appContext";
import { Link } from "@/lib/router";
import { getOffers } from "@/services/api/food";
import type { OfferRecord } from "@/services/api/types";

export default function OffersPage() {
  const { bundle, addDraftItem } = useApp();
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOffers();
      setOffers(res.offers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load food offers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const stallsById = useMemo(
    () => new Map((bundle?.stalls ?? []).map((s) => [s.id, s])),
    [bundle?.stalls],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
      <header className="border-b border-line pb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-fiesta">Festival Food Deals (/api/offers)</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">Food Offers</h1>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Verified food offers and combos from confirmed COLOURS ’27 stalls. Tap Map on any offer to locate its stall directly.
        </p>
      </header>

      <div className="mt-8">
        {loading && <LoadingBlock label="Loading approved food offers…" rows={3} />}
        {error && <ErrorBlock message={error} onRetry={load} />}
        {!loading && !error && offers.length === 0 && (
          <EmptyBlock
            title="No active offers yet"
            body="Approved stall offers will appear here once published."
            action={
              <Link to="/food" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-5 text-sm font-semibold text-white">
                Browse Food &amp; Stalls
              </Link>
            }
          />
        )}

        {!loading && !error && offers.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => {
              const stall = stallsById.get(offer.stallId);
              const stallNumber = stall?.stallNumber || offer.stallId.match(/(\d{1,3})$/)?.[1]?.padStart(3, "0") || "";
              const mapHref = stallNumber
                ? `/map?location=${encodeURIComponent(offer.stallId)}&stall=${encodeURIComponent(stallNumber)}`
                : `/map?location=${encodeURIComponent(offer.stallId)}`;
              const pct =
                offer.originalPrice > 0
                  ? Math.round(((offer.originalPrice - offer.offerPrice) / offer.originalPrice) * 100)
                  : 0;
              return (
                <article key={offer.id} className="flex flex-col overflow-hidden rounded-[4px] border border-line bg-white">
                  <div className="relative aspect-[16/9] bg-mist">
                    <img src={offer.image || stall?.image || "/img/biryani.jpg"} alt={offer.title} loading="lazy" className="size-full object-cover" />
                    {pct > 0 && (
                      <span className="absolute left-3 top-3 rounded-[3px] bg-food px-2.5 py-1 text-xs font-bold text-ink">
                        {pct}% OFF
                      </span>
                    )}
                    <span className="absolute right-3 top-3 rounded-[3px] bg-ink px-2.5 py-1 text-xs font-bold text-white">
                      {offer.type}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-xl font-semibold leading-snug">{offer.title}</h2>
                      {stallNumber && (
                        <span className="shrink-0 rounded-[3px] border border-line bg-mist px-2 py-0.5 font-mono text-xs font-bold text-ink">
                          Stall #{stallNumber}
                        </span>
                      )}
                    </div>
                    {stall && (
                      <p className="mt-1 text-xs font-semibold text-art">
                        {stall.name} · Stall #{stallNumber || stall.stallNumber}
                      </p>
                    )}
                    <p className="mt-2 line-clamp-2 text-sm text-mute">{offer.description}</p>

                    <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
                      <p className="text-xl font-bold text-ink">
                        ₹{offer.offerPrice}{" "}
                        <span className="text-sm font-normal text-mute line-through">₹{offer.originalPrice}</span>
                      </p>
                      <span className="text-xs text-mute">
                        {offer.validFrom} – {offer.validTo}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        to={`/stalls/${encodeURIComponent(offer.stallId)}`}
                        className="inline-flex h-11 flex-1 items-center justify-center rounded-[3px] border border-line px-3 text-sm font-semibold hover:border-ink"
                      >
                        View Stall
                      </Link>
                      <Link
                        to={mapHref}
                        className="inline-flex h-11 items-center gap-1.5 rounded-[3px] border border-ink/25 px-3.5 text-sm font-semibold text-ink hover:border-ink"
                      >
                        <MapPinIcon size={16} weight="bold" /> {stallNumber ? `Map #${stallNumber}` : "Map"}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          addDraftItem({
                            kind: "food",
                            title: offer.title,
                            date: bundle?.festival?.startDate?.slice(0, 10) || "2027-01-07",
                            startTime: "13:00",
                            endTime: "13:30",
                            venue: stall?.name,
                            costPerPerson: offer.offerPrice,
                            stallId: offer.stallId,
                            mapLocationId: offer.stallId,
                          })
                        }
                        className="inline-flex h-11 items-center gap-1 rounded-[3px] bg-ink px-4 text-sm font-semibold text-white hover:bg-soot"
                      >
                        <PlusIcon size={15} weight="bold" /> Plan
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
