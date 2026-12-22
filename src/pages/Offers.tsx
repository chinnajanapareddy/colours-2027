import { useMemo, useState } from "react";
import { FESTIVAL_DAYS, offerValidOn, offers } from "@/data";
import { OfferCard } from "@/components/cards";
import { Button, Chip, EmptyState, PageHeader, SampleNotice } from "@/components/ui/primitives";

export default function Offers() {
  const types = useMemo(() => Array.from(new Set(offers.map((o) => o.type))), []);
  const [type, setType] = useState("all");
  const [day, setDay] = useState("all");
  const list = offers.filter((o) => (type === "all" || o.type === type) && (day === "all" || offerValidOn(o, day)));

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow="Hot Festival Deals"
        title={
          <>
            COMBOS, SPECIALS &amp; <span className="text-[var(--gold)]">DEALS</span>
          </>
        }
      >
        Curated combo meals, festival specials, and limited-time deals approved by the COLOURS 2027 organising team.
      </PageHeader>

      <section className="wrap py-8 sm:py-12">
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Offer type">
          <Chip active={type === "all"} tone="tomato" onClick={() => setType("all")} count={offers.length}>
            All
          </Chip>
          {types.map((t) => (
            <Chip key={t} active={type === t} tone="tomato" onClick={() => setType(t)}>
              {t}
            </Chip>
          ))}
        </div>

        <div className="mb-8 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Day">
          <Chip active={day === "all"} tone="mustard" onClick={() => setDay("all")}>
            All days
          </Chip>
          {FESTIVAL_DAYS.map((d) => (
            <Chip key={d.iso} active={day === d.iso} tone="mustard" onClick={() => setDay(d.iso)}>
              {d.label}
            </Chip>
          ))}
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon="tag"
            title="No offers match"
            body="Try another day or offer type."
            action={
              <Button
                tone="tomato"
                onClick={() => {
                  setType("all");
                  setDay("all");
                }}
              >
                Show all offers
              </Button>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((o, i) => (
              <OfferCard key={o.id} offer={o} delay={i * 40} />
            ))}
          </div>
        )}
        <SampleNotice className="mt-10" />
      </section>
    </div>
  );
}
