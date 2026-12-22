import { useEffect, useMemo, useState } from "react";
import {
  categoryById,
  menuForStall,
  offersForStall,
  rupee,
  stallById,
  stallNumber,
  stalls,
  type Diet,
} from "@/data";
import { Link, useLocation } from "@/lib/router";
import { dishOffer, FavouriteButton, OfferCard, StallCard, addDishToPlan } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { ConfirmActionButton } from "@/components/ui/motion";
import { toast } from "@/components/ui/toast";
import { BrushDivider, Button, Chip, DataTag, DietMark, EmptyState, SampleNotice } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

export default function StallProfile({ id }: { id: string }) {
  const stall = stallById(id);
  const { query } = useLocation();
  const selectedDishId = query.get("dish");
  const [diet, setDiet] = useState<"all" | Diet>("all");
  const [tab, setTab] = useState<"menu" | "offers" | "about" | "reviews">("menu");
  const [activeImage, setActiveImage] = useState(stall?.image ?? "");

  const menu = useMemo(() => (stall ? menuForStall(stall.id) : []), [stall]);
  const gallery = useMemo(
    () => stall ? Array.from(new Set([stall.image, ...menu.map((item) => item.image).filter((image): image is string => !!image)])).slice(0, 5) : [],
    [stall, menu],
  );
  const sections = useMemo(() => {
    const filtered = menu.filter((m) => diet === "all" || m.diet === diet);
    const map = new Map<string, typeof filtered>();
    filtered.forEach((m) => map.set(m.section, [...(map.get(m.section) ?? []), m]));
    return Array.from(map.entries());
  }, [menu, diet]);

  useEffect(() => {
    if (!selectedDishId) return;
    setTab("menu");
    const selectedDish = menu.find((item) => item.id === selectedDishId);
    if (selectedDish?.image) setActiveImage(selectedDish.image);
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`dish-${selectedDishId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [id, menu, selectedDishId]);

  if (!stall) {
    return (
      <div className="wrap py-20">
        <EmptyState
          icon="store"
          title="We couldn’t find that stall"
          body="It may have moved, or the link might be old. Browse every stall on the ground instead."
          action={<Button to="/stalls" tone="tomato">Explore stalls</Button>}
        />
      </div>
    );
  }

  const offs = offersForStall(stall.id);
  const similar = stalls.filter((s) => s.id !== stall.id && s.categoryIds.some((c) => stall.categoryIds.includes(c))).slice(0, 3);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `${stall.name} · COLOURS 2027`, text: stall.tagline, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied");
      }
    } catch {
      /* dismissed */
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Restaurant-style Hero Banner */}
      <section className="relative isolate overflow-hidden bg-[var(--primary)] text-white">
        <img src={activeImage || stall.image} alt={stall.name} className="absolute inset-0 -z-20 size-full object-cover opacity-55" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#64172F] via-[#64172F]/75 to-[#39231E]/35" />

        <div className="wrap pb-12 pt-6 sm:pb-16 sm:pt-10">
          <nav aria-label="Breadcrumb" className="mb-10 flex items-center justify-between gap-2 text-xs font-bold text-white/90 sm:mb-16">
            <Link to="/stalls" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#39231E]/65 px-3.5 backdrop-blur transition hover:bg-[var(--primary)]">
              <Icon name="arrow" size={14} className="rotate-180" /> All Stalls
            </Link>
            <FavouriteButton id={`stall:${stall.id}`} label={stall.name} className="!size-10" />
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-extrabold text-[#39231E]">
              Stall {stallNumber(stall)}
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
              {stall.allocationStatus === "pending_allocation" || stall.status === "pending"
                ? "Allocation pending"
                : stall.allocationStatus === "confirmed"
                  ? "Confirmed stall"
                  : "Status unverified"}
            </span>
            {stall.categoryIds.map((c) => (
              <span key={c} className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                {categoryById(c)?.name}
              </span>
            ))}
            {stall.popular && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--orange)] px-3 py-1 text-xs font-bold text-white">
                <Icon name="flame" size={12} /> Popular
              </span>
            )}
          </div>

          <h1 className="display-bold mt-4 max-w-4xl text-4xl text-white sm:text-6xl">{stall.name}</h1>
          <p className="mt-3 max-w-xl text-base text-white/85 sm:text-lg">{stall.tagline}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button to="/map" tone="burgundy" icon="map">
              Open Festival Map
            </Button>
            <Button tone="mustard" icon="share" onClick={share}>
              Share
            </Button>
          </div>
          {gallery.length > 1 && (
            <div className="mt-4 flex gap-2" role="group" aria-label="Stall photo gallery">
              {gallery.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  aria-label={`Show stall photo ${index + 1}`}
                  aria-pressed={activeImage === image}
                  onClick={() => setActiveImage(image)}
                  className={cn("size-12 overflow-hidden rounded-xl border-2 transition sm:size-14", activeImage === image ? "border-[var(--gold)]" : "border-white/30")}
                >
                  <img src={image} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <BrushDivider fill="var(--bg)" className="-mt-4" />
      </section>

      {/* Section Tabs */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="wrap flex gap-2 overflow-x-auto py-3 no-scrollbar" role="tablist" aria-label="Stall sections">
          {(
            [
              ["menu", stall.mainCategory === "games" ? "Details" : `Menu (${menu.length})`],
              ["about", "About"],
              ["offers", `Offers (${offs.length})`],
              ["reviews", "Reviews"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`tap shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                tab === k
                  ? "bg-[var(--primary)] text-white shadow-sm"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="wrap grid gap-8 py-8 sm:py-12 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          {tab === "menu" && (stall.allocationStatus === "pending_allocation" || stall.status === "pending" ? (
            <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
              <p className="eyebrow text-[var(--orange)]">Auction Status</p>
              <h2 className="display-bold mt-1 text-3xl text-[var(--text)]">Pending Official Allocation</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                Stall #{stallNumber(stall)} is reserved in the 152-stall festival ground system and awaits verified category allocation after the COLOURS 2027 Fete Food &amp; Game Auctions (16–17 December 2026 at Abdul Kalam Bhavan Seminar Hall).
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button to="/about#auction" tone="tomato" size="sm">
                  View Auction Guidelines
                </Button>
                <Button to="/categories" tone="cream" size="sm">
                  Explore Proposed Categories
                </Button>
              </div>
            </section>
          ) : stall.mainCategory === "games" ? (
            <section className="rounded-3xl border border-[var(--primary)]/30 bg-[var(--surface)] p-6 sm:p-8">
              <p className="eyebrow text-[var(--primary)]">Fete – Game Stall</p>
              <h2 className="display-bold mt-1 text-3xl text-[var(--text)]">
                {stall.gameName || stall.name}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">{stall.description}</p>
              <dl className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-[var(--bg)] p-4">
                  <dt className="text-xs font-bold uppercase text-[var(--text-muted)]">Participation Price</dt>
                  <dd className="mt-1 font-display text-2xl text-[var(--primary)]">
                    {stall.gamePrice != null ? rupee(stall.gamePrice) : "Pending / On-site"}
                  </dd>
                </div>
                <div className="rounded-2xl bg-[var(--bg)] p-4">
                  <dt className="text-xs font-bold uppercase text-[var(--text-muted)]">Duration</dt>
                  <dd className="mt-1 font-display text-xl text-[var(--text)]">
                    {stall.gameDuration || "On-site session"}
                  </dd>
                </div>
                <div className="rounded-2xl bg-[var(--bg)] p-4">
                  <dt className="text-xs font-bold uppercase text-[var(--text-muted)]">Availability</dt>
                  <dd className="mt-1 font-display text-xl text-[#2E7D32]">Active Arena</dd>
                </div>
              </dl>
              {stall.gameRules && (
                <div className="mt-5 rounded-2xl bg-[var(--surface-2)] p-4 text-sm text-[var(--text)]">
                  <strong className="font-bold text-[var(--primary)]">Game Rules: </strong>
                  {stall.gameRules}
                </div>
              )}
            </section>
          ) : (
            /* Image-Based Food Menu */
            <section aria-labelledby="menu-h">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow mb-1 text-[var(--primary)]">Digital Food Menu</p>
                  <h2 id="menu-h" className="display-bold text-3xl text-[var(--text)] sm:text-4xl">
                    The Menu
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Diet filter">
                  <Chip active={diet === "all"} tone="tomato" onClick={() => setDiet("all")}>All</Chip>
                  <Chip active={diet === "veg"} tone="mustard" onClick={() => setDiet("veg")}>
                    <span className="size-2 rounded-full bg-[#2E7D32]" /> Veg
                  </Chip>
                  <Chip active={diet === "nonveg"} tone="tomato" onClick={() => setDiet("nonveg")}>
                    <span className="size-2 rounded-full bg-[var(--primary)]" /> Non-veg
                  </Chip>
                  <Chip active={diet === "egg"} tone="orange" onClick={() => setDiet("egg")}>
                    <span className="size-2 rounded-full bg-[#D97706]" /> Egg
                  </Chip>
                </div>
              </div>

            {sections.length === 0 ? (
              <EmptyState
                title="No dishes in this filter"
                body="This stall doesn’t list any dishes that match."
                action={<Button tone="tomato" onClick={() => setDiet("all")}>Show all dishes</Button>}
              />
            ) : (
              <div className="space-y-8">
                {sections.map(([name, items]) => (
                  <div key={name}>
                    <h3 className="mb-4 border-b border-[var(--border)] pb-2 font-display text-xl uppercase text-[var(--primary)]">
                      {name}
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {items.map((m) => {
                        const offer = dishOffer(m);
                        const dishImg = m.image || stall.image;
                        return (
                          <article
                            id={`dish-${m.id}`}
                            key={m.id}
                            className={cn("card-fest flex gap-3.5 overflow-hidden p-3.5 transition-shadow", selectedDishId === m.id && "ring-2 ring-[var(--gold)] shadow-[var(--shadow-floating)]")}
                          >
                            <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl bg-[var(--primary)]">
                              <img src={dishImg} alt={m.name} loading="lazy" className="size-full object-cover" />
                              {!m.available && (
                                <span className="absolute inset-x-0 bottom-0 bg-[#241A16]/90 py-0.5 text-center text-[10px] font-bold text-[var(--gold)]">
                                  Sold out
                                </span>
                              )}
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <div className="flex items-center gap-2">
                                  <DietMark diet={m.diet} />
                                  {m.popular && (
                                    <span className="rounded-full bg-[var(--gold)]/30 px-2 py-0.5 text-[10px] font-bold text-[var(--text)]">
                                      Popular
                                    </span>
                                  )}
                                  {offer && (
                                    <span className="rounded-full bg-[var(--primary)] px-2 py-0.5 text-[10px] font-bold text-white">
                                      {offer.type}
                                    </span>
                                  )}
                                  <FavouriteButton id={`dish:${m.id}`} label={m.name} />
                                </div>
                                <h4 className="mt-1 font-display text-base uppercase leading-snug text-[var(--text)]">{m.name}</h4>
                                <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]">{m.description}</p>
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <span className="font-display text-lg text-[var(--primary)]">{rupee(m.price)}</span>
                                {m.available ? (
                                  <ConfirmActionButton
                                    idleLabel="Add"
                                    confirmedLabel="Added"
                                    onAction={() => addDishToPlan(m)}
                                  />
                                ) : (
                                  <span className="text-xs font-semibold text-[var(--text-muted)]">Sold out</span>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <DataTag /> Prices shown are in ₹ and reflect verified or sample festival menus.
            </div>
          </section>
          ))}

          {/* Offers */}
          {tab === "offers" && (
            offs.length > 0 ? (
              <section aria-labelledby="so-h">
                <p className="eyebrow mb-1 text-[var(--primary)]">Special Offers</p>
                <h2 id="so-h" className="display-bold mb-5 text-3xl text-[var(--text)] sm:text-4xl">Deals Here</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {offs.map((o) => (
                    <OfferCard key={o.id} offer={o} />
                  ))}
                </div>
              </section>
            ) : (
              <EmptyState icon="tag" title="No active offers" body="Check back soon for stall combos and festival discounts." />
            )
          )}

          {/* Information */}
          {tab === "about" && (
            <section className="card-fest p-6 sm:p-8">
              <p className="eyebrow text-[var(--primary)]">Stall Information</p>
              <h2 className="display-bold mt-1 text-2xl text-[var(--text)] sm:text-3xl">{stall.name}</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">{stall.description || stall.tagline}</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-[var(--surface-2)] p-4 text-sm">
                  <span className="block text-xs font-bold uppercase text-[var(--text-muted)]">Stall Number</span>
                  <span className="mt-1 block font-serif text-lg font-bold text-[var(--text)]">#{stallNumber(stall)}</span>
                </div>
                <div className="rounded-2xl bg-[var(--surface-2)] p-4 text-sm">
                  <span className="block text-xs font-bold uppercase text-[var(--text-muted)]">Managed By</span>
                  <span className="mt-1 block font-serif text-lg font-bold text-[var(--text)]">{stall.vendor}</span>
                </div>
              </div>
            </section>
          )}

          {tab === "reviews" && (
            <section className="card-fest p-6 sm:p-8">
              <p className="eyebrow text-[var(--primary)]">Visitor feedback</p>
              <h2 className="display-bold mt-1 text-2xl text-[var(--text)] sm:text-3xl">Reviews</h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                Verified ratings and visitor reviews are not available in the current festival data, so no score is shown.
              </p>
            </section>
          )}
        </div>

        {/* Restaurant Details Sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card-fest overflow-hidden">
            <img src={activeImage || stall.image} alt={`${stall.name} stall`} loading="lazy" className="aspect-[16/10] w-full object-cover" />
            <div className="p-5">
              <p className="eyebrow text-[var(--primary)]">About This Kitchen</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{stall.description || stall.tagline}</p>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-2.5">
                  <dt className="text-[var(--text-muted)]">Kitchen</dt>
                  <dd className="text-right font-bold">{stall.vendor}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-2.5">
                  <dt className="text-[var(--text-muted)]">Stall Number</dt>
                  <dd className="font-bold">{stallNumber(stall)}</dd>
                </div>
              </dl>
              <Button to="/map" tone="crimson" block icon="map" className="mt-5">
                Open Festival Map
              </Button>
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                Stall-specific directions will be enabled once an approved stall-to-map position is available.
              </p>
            </div>
          </div>
          <SampleNotice />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="bg-[var(--primary)] text-white">
          <BrushDivider fill="#FFF6DE" flip className="-mb-1" />
          <div className="wrap py-12">
            <h2 className="display-bold mb-6 text-2xl sm:text-4xl">Similar Kitchens</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((s) => (
                <StallCard key={s.id} stall={s} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
