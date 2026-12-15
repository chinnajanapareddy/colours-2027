import { categories, stalls } from "@/data";
import { CategoryTile, StallCard } from "@/components/cards";
import { Link } from "@/lib/router";
import { Icon } from "@/components/ui/Icon";
import { PageHeader, SampleNotice } from "@/components/ui/primitives";

export default function Categories() {
  return (
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader
        eyebrow="Food Categories"
        title={
          <>
            PICK YOUR <span className="text-[#F5B82E]">CRAVING</span>
          </>
        }
      >
        Eight street-food zones across the Aditya University festival ground. Tap a category to explore its kitchens.
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {categories.map((c, i) => (
            <CategoryTile key={c.id} category={c} index={i} size="lg" />
          ))}
        </div>
      </section>

      <section className="border-t border-[#241A16]/10 bg-white py-10 sm:py-16">
        <div className="wrap space-y-12">
          {categories.map((c) => {
            const list = stalls.filter((s) => s.categoryIds.includes(c.id)).slice(0, 3);
            return (
              <div key={c.id}>
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="eyebrow text-[#F28C28]">{c.short}</p>
                    <h2 className="display-bold mt-1 text-2xl text-[#241A16] sm:text-4xl">{c.name}</h2>
                    <p className="mt-1 text-sm text-[#78665A]">{c.blurb}</p>
                  </div>
                  <Link
                    to={`/stalls?cat=${c.id}`}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#D94332] px-4 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#9E2424]"
                  >
                    See all <Icon name="arrow" size={14} />
                  </Link>
                </div>
                <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
                  {list.map((s) => (
                    <div key={s.id} className="w-[78%] shrink-0 snap-start sm:w-auto [&>article]:h-full">
                      <StallCard stall={s} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <SampleNotice />
        </div>
      </section>
    </div>
  );
}
