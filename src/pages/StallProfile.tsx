import { useMemo, useState } from "react";
import {
  categoryById,
  menuForStall,
  offersForStall,
  rupee,
  slotForStall,
  stallById,
  stallNumber,
  stalls,
  type Diet,
} from "@/data";
import { Link } from "@/lib/router";
import { dishOffer, OfferCard, StallCard, addDishToPlan } from "@/components/cards";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/toast";
import { BrushDivider, Button, Chip, DataTag, DietMark, EmptyState, SampleNotice } from "@/components/ui/primitives";

export default function StallProfile({ id }: { id: string }) {
  const stall = stallById(id);
  const [diet, setDiet] = useState<"all" | Diet>("all");

  const menu = useMemo(() => (stall ? menuForStall(stall.id) : []), [stall]);
  const sections = useMemo(() => {
    const filtered = menu.filter((m) => diet === "all" || m.diet === diet);
    const map = new Map<string, typeof filtered>();
    filtered.forEach((m) => map.set(m.section, [...(map.get(m.section) ?? []), m]));
    return Array.from(map.entries());
  }, [menu, diet]);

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

  const slot = slotForStall(stall.id);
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
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      {/* Restaurant-style Hero Banner */}
      <section className="relative isolate overflow-hidden bg-[#641919] text-white">
        <img src={stall.image} alt={stall.name} className="absolute inset-0 -z-20 size-full object-cover opacity-55" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#641919] via-[#641919]/75 to-[#241A16]/35" />

        <div className="wrap pb-12 pt-6 sm:pb-16 sm:pt-10">
          <nav aria-label="Breadcrumb" className="mb-12 flex items-center gap-2 text-xs font-bold text-white/90 sm:mb-20">
            <Link to="/stalls" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#241A16]/65 px-3.5 backdrop-blur transition hover:bg-[#9E2424]">
              <Icon name="arrow" size={14} className="rotate-180" /> All Stalls
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#F5B82E] px-3 py-1 text-xs font-extrabold text-[#241A16]">
              Stall {stallNumber(stall)}
            </span>
            {stall.categoryIds.map((c) => (
              <span key={c} className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                {categoryById(c)?.name}
              </span>
            ))}
            {stall.popular && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F28C28] px-3 py-1 text-xs font-bold text-white">
                <Icon name="flame" size={12} /> Popular
              </span>
            )}
          </div>

          <h1 className="display-bold mt-4 max-w-4xl text-4xl text-white sm:text-6xl">{stall.name}</h1>
          <p className="mt-3 max-w-xl text-base text-[#FFF6DE]/90 sm:text-lg">{stall.tagline}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button to={`/map?stall=${stall.id}`} tone="tomato" icon="pin">
              Find on Map
            </Button>
            <Button tone="mustard" icon="share" onClick={share}>
              Share
            </Button>
          </div>
        </div>
        <BrushDivider fill="#FFF6DE" className="-mt-4" />
      </section>

      <div className="wrap grid gap-8 py-8 sm:py-12 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          {stall.allocationStatus === "pending_allocation" || stall.status === "pending" ? (
            <section className="rounded-3xl border border-[#241A16]/10 bg-white p-6 sm:p-8">
              <p className="eyebrow text-[#F28C28]">Auction Status</p>
              <h2 className="display-bold mt-1 text-3xl text-[#241A16]">Pending Official Allocation</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#78665A]">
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
            <section className="rounded-3xl border border-[#7C3AED]/20 bg-white p-6 sm:p-8">
              <p className="eyebrow text-[#7C3AED]">Fete – Game Stall</p>
              <h2 className="display-bold mt-1 text-3xl text-[#241A16]">
                {stall.gameName || stall.name}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#78665A]">{stall.description}</p>
              <dl className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#FFF6DE] p-4">
                  <dt className="text-xs font-bold uppercase text-[#78665A]">Participation Price</dt>
                  <dd className="mt-1 font-display text-2xl text-[#9E2424]">
                    {stall.gamePrice != null ? rupee(stall.gamePrice) : "Pending / On-site"}
                  </dd>
                </div>
                <div className="rounded-2xl bg-[#FFF6DE] p-4">
                  <dt className="text-xs font-bold uppercase text-[#78665A]">Duration</dt>
                  <dd className="mt-1 font-display text-xl text-[#241A16]">
                    {stall.gameDuration || "On-site session"}
                  </dd>
                </div>
                <div className="rounded-2xl bg-[#FFF6DE] p-4">
                  <dt className="text-xs font-bold uppercase text-[#78665A]">Availability</dt>
                  <dd className="mt-1 font-display text-xl text-[#2E7D32]">Active Arena</dd>
                </div>
              </dl>
              {stall.gameRules && (
                <div className="mt-5 rounded-2xl bg-[#FFF6DE]/70 p-4 text-sm text-[#241A16]">
                  <strong className="font-bold text-[#7C3AED]">Game Rules: </strong>
                  {stall.gameRules}
                </div>
              )}
            </section>
          ) : (
            /* Image-Based Food Menu */
            <section aria-labelledby="menu-h">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow mb-1 text-[#D94332]">Digital Food Menu</p>
                  <h2 id="menu-h" className="display-bold text-3xl text-[#241A16] sm:text-4xl">
                    The Menu
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Diet filter">
                  <Chip active={diet === "all"} tone="tomato" onClick={() => setDiet("all")}>All</Chip>
                  <Chip active={diet === "veg"} tone="mustard" onClick={() => setDiet("veg")}>
                    <span className="size-2 rounded-full bg-[#2E7D32]" /> Veg
                  </Chip>
                  <Chip active={diet === "nonveg"} tone="tomato" onClick={() => setDiet("nonveg")}>
                    <span className="size-2 rounded-full bg-[#D94332]" /> Non-veg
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
                    <h3 className="mb-4 border-b border-[#241A16]/12 pb-2 font-display text-xl uppercase text-[#9E2424]">
                      {name}
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {items.map((m) => {
                        const offer = dishOffer(m);
                        const dishImg = m.image || stall.image;
                        return (
                          <article key={m.id} className="card-fest flex gap-3.5 overflow-hidden p-3.5">
                            <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl bg-[#641919]">
                              <img src={dishImg} alt={m.name} loading="lazy" className="size-full object-cover" />
                              {!m.available && (
                                <span className="absolute inset-x-0 bottom-0 bg-[#241A16]/90 py-0.5 text-center text-[10px] font-bold text-[#F5B82E]">
                                  Sold out
                                </span>
                              )}
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <div className="flex items-center gap-2">
                                  <DietMark diet={m.diet} />
                                  {m.popular && (
                                    <span className="rounded-full bg-[#F5B82E]/30 px-2 py-0.5 text-[10px] font-bold text-[#241A16]">
                                      Popular
                                    </span>
                                  )}
                                  {offer && (
                                    <span className="rounded-full bg-[#D94332] px-2 py-0.5 text-[10px] font-bold text-white">
                                      {offer.type}
                                    </span>
                                  )}
                                </div>
                                <h4 className="mt-1 font-display text-base uppercase leading-snug text-[#241A16]">{m.name}</h4>
                                <p className="mt-0.5 line-clamp-2 text-xs text-[#78665A]">{m.description}</p>
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <span className="font-display text-lg text-[#9E2424]">{rupee(m.price)}</span>
                                <button
                                  type="button"
                                  aria-label={`Add ${m.name} to my plan`}
                                  disabled={!m.available}
                                  onClick={() => addDishToPlan(m)}
                                  className="tap inline-flex min-h-8 items-center gap-1 rounded-xl bg-[#F5B82E] px-3 text-xs font-bold text-[#241A16] transition hover:bg-[#F28C28] hover:text-white disabled:opacity-40"
                                >
                                  <Icon name="plus" size={13} stroke={2.8} /> Add
                                </button>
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

            <div className="mt-5 flex items-center gap-2 text-xs text-[#78665A]">
              <DataTag /> Prices shown are in ₹ and reflect verified or sample festival menus.
            </div>
          </section>
          )}

          {/* Offers */}
          {offs.length > 0 && (
            <section aria-labelledby="so-h">
              <p className="eyebrow mb-1 text-[#D94332]">Special Offers</p>
              <h2 id="so-h" className="display-bold mb-5 text-3xl text-[#241A16] sm:text-4xl">Deals Here</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {offs.map((o) => (
                  <OfferCard key={o.id} offer={o} />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Restaurant Details Sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card-fest overflow-hidden">
            <img src={stall.image} alt={`${stall.name} kitchen`} loading="lazy" className="aspect-[16/10] w-full object-cover" />
            <div className="p-5">
              <p className="eyebrow text-[#D94332]">About This Kitchen</p>
              <p className="mt-2 text-sm leading-relaxed text-[#78665A]">{stall.description}</p>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3 border-t border-[#241A16]/10 pt-2.5">
                  <dt className="text-[#78665A]">Kitchen</dt>
                  <dd className="text-right font-bold">{stall.vendor}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-[#241A16]/10 pt-2.5">
                  <dt className="text-[#78665A]">Stall Number</dt>
                  <dd className="font-bold">{stallNumber(stall)}</dd>
                </div>
                {slot && (
                  <div className="flex justify-between gap-3 border-t border-[#241A16]/10 pt-2.5">
                    <dt className="text-[#78665A]">Location</dt>
                    <dd className="font-bold capitalize">
                      {slot.side === "pending"
                        ? "Pending Ground Coords"
                        : `${{ top: "North", right: "East", bottom: "South", left: "West" }[slot.side] ?? "Ground"} row`}
                    </dd>
                  </div>
                )}
              </dl>
              <Button to={`/map?stall=${stall.id}`} tone="crimson" block icon="route" className="mt-5">
                Show Walking Route
              </Button>
            </div>
          </div>
          <SampleNotice />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="bg-[#9E2424] text-white">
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
