import { CaretDownIcon, MapPinIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { STALL, STALLS, type Dish, type Stall } from "@/data/stalls";
import { useFestival } from "@/lib/festival";
import { DAYS } from "@/lib/time";
import { cn } from "@/utils/cn";
import { Promote } from "./Promote";
import { Photo, Title, VegMark } from "./ui";

const BUDGETS = [
  { label: "Any price", max: Infinity },
  { label: "Under ₹100", max: 100 },
  { label: "Under ₹50", max: 50 },
];

function StallCard({ stall, match }: { stall: Stall; match: (d: Dish) => boolean }) {
  const { addMeal, showOnMap } = useFestival();
  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden bg-food md:aspect-[16/10]">
        <Photo key={stall.id} id={stall.photo} alt={stall.alt} sizes="(min-width: 1024px) 50vw, 100vw" />
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <p className="text-xl leading-snug font-medium">{stall.line}</p>
        <button type="button" onClick={() => showOnMap("food-street")} className="flex shrink-0 items-center gap-1.5 py-1 font-semibold underline-offset-4 hover:underline">
          <MapPinIcon size={17} weight="bold" />
          Stall {stall.number}
        </button>
      </div>
      <p className="text-mute">Open {stall.hours}</p>

      <ul className="mt-4">
        {stall.menu.map((d) => (
          <li key={d.name} className={cn("grid grid-cols-[1rem_1fr_auto] items-start gap-x-3 border-t border-line py-2.5 transition-opacity duration-300", !match(d) && "opacity-30")}>
            <VegMark veg={d.veg} className="mt-1" />
            <span className="leading-snug">
              <span className="font-semibold">{d.name}</span>
              {d.note && <span className="block text-[0.9375rem] text-mute">{d.note}</span>}
            </span>
            <span className="text-xl leading-tight font-semibold font-stretch-85%">₹{d.price}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        <span className="font-medium">Plan a stop here</span>
        <div className="flex gap-1.5">
          {DAYS.map((d) => (
            <button
              key={d.n}
              type="button"
              onClick={() => addMeal(stall.id, d.n)}
              aria-label={`Eat at ${stall.name} on ${d.long}`}
              className="h-11 rounded-[3px] bg-mist px-4 font-semibold transition-colors hover:bg-food"
            >
              {d.short}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Food() {
  const [open, setOpen] = useState<string>("bajji");
  const [veg, setVeg] = useState(false);
  const [budget, setBudget] = useState(0);
  const max = BUDGETS[budget].max;
  const match = (d: Dish) => (!veg || d.veg) && d.price <= max;
  const count = STALLS.reduce((n, s) => n + s.menu.filter(match).length, 0);

  return (
    <section id="food" aria-labelledby="food-title" className="px-4 py-16 md:px-8 md:py-28">
      <div className="mb-7 md:mb-10">
        <Title>
          <span id="food-title">What’s cooking</span>
        </Title>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={veg}
          onClick={() => setVeg((v) => !v)}
          className={cn("flex h-11 items-center gap-2 rounded-[3px] px-3.5 font-semibold transition-colors", veg ? "bg-ink text-white" : "bg-mist hover:bg-line")}
        >
          <VegMark veg />
          Veg only
        </button>
        <div role="group" aria-label="Budget" className="order-3 flex w-full rounded-[3px] bg-mist p-1 md:order-2 md:w-auto">
          {BUDGETS.map((b, i) => (
            <button
              key={b.label}
              type="button"
              aria-pressed={i === budget}
              onClick={() => setBudget(i)}
              className={cn("h-9 flex-1 rounded-[2px] px-2 font-semibold whitespace-nowrap transition-colors font-stretch-90% md:flex-none md:px-3", i === budget ? "bg-white" : "text-mute hover:text-ink")}
            >
              {b.label}
            </button>
          ))}
        </div>
        <p className="order-2 ml-auto text-mute md:order-3 md:ml-2" aria-live="polite">
          {count} dishes
        </p>
      </div>

      <Promote />

      <div className="mt-8 grid gap-x-14 lg:mt-12 lg:grid-cols-2">
        <ul className="lg:pr-6">
          {STALLS.map((s) => {
            const on = s.id === open;
            const some = s.menu.some(match);
            return (
              <li key={s.id} className="border-t border-line lg:border-0">
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpen(on ? "" : s.id)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && window.innerWidth >= 1024 && setOpen(s.id)}
                  className="flex w-full items-center justify-between py-2.5 text-left lg:py-[0.32rem]"
                >
                  <span
                    className={cn(
                      "text-[clamp(2rem,3.9vw,4rem)] leading-[1.04] font-semibold tracking-[-0.025em] whitespace-nowrap transition-[font-stretch,color] duration-500 ease-widen",
                      on ? "text-ink" : some ? "text-faint hover:text-ink" : "text-line",
                    )}
                    style={{ fontStretch: on ? "118%" : "75%" }}
                  >
                    {s.name}
                  </span>
                  <CaretDownIcon size={22} weight="bold" className={cn("shrink-0 transition-transform duration-300 lg:hidden", on && "rotate-180")} />
                </button>
                {on && (
                  <div className="pt-1 pb-8 lg:hidden">
                    <StallCard stall={s} match={match} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="hidden lg:block">
          <div className="sticky top-24">
            <StallCard stall={STALL[open] ?? STALLS[0]} match={match} />
          </div>
        </div>
      </div>
    </section>
  );
}
