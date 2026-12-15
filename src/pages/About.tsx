import hero from "@/assets/hero.jpg";
import { festival, offers, stalls } from "@/data";
import { Icon, type IconName } from "@/components/ui/Icon";
import { BrushDivider, Button, PageHeader, SampleNotice } from "@/components/ui/primitives";

export default function About() {
  const pillars: { icon: IconName; title: string; body: string; accent: string }[] = [
    {
      icon: "fork",
      title: "Street Food Craft",
      body: "From authentic Godavari tiffins and copper-handi dum biryani to wood-fired pizza and kulhad chai — every dish in one place.",
      accent: "bg-[#D94332] text-white",
    },
    {
      icon: "sparkle",
      title: "Culture & Energy",
      body: "Three days of university concerts, live performances, culinary showcases and celebrations for students across India.",
      accent: "bg-[#F28C28] text-white",
    },
    {
      icon: "map",
      title: "Guided Navigation",
      body: "An interactive festival map that highlights stalls, facilities, and walking routes directly from the Main Entrance.",
      accent: "bg-[#F5B82E] text-[#241A16]",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader
        eyebrow="About the Festival"
        title={
          <>
            COLOURS <span className="text-[#F5B82E]">’27</span> · ADITYA UNIVERSITY
          </>
        }
      >
        {festival.event} — {festival.dates} at {festival.venue}.
      </PageHeader>

      <section className="wrap grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="eyebrow mb-2 text-[#D94332]">Festival Story</p>
          <h2 className="display-bold text-3xl text-[#241A16] sm:text-4xl">
            Where Aditya University’s youth, culture and street-food passion come alive.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#78665A] sm:text-base">
            Every January on the Surampalem campus, COLOURS gathers thousands of students, performers and food artisans. This platform brings together live stall menus, special offers, personalised AI planning and ground navigation.
          </p>

          <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fact label="Dates" value="Jan 7–9" />
            <Fact label="Venue" value="Surampalem" />
            <Fact label="Stalls" value={`${stalls.length}+`} />
            <Fact label="Offers" value={String(offers.length)} />
          </dl>
        </div>

        <div className="overflow-hidden rounded-3xl border-4 border-white shadow-[0_24px_48px_-18px_rgba(100,25,25,0.28)]">
          <img src={hero} alt="COLOURS 2027 festival evening" className="aspect-[4/3] w-full object-cover" />
        </div>
      </section>

      <section className="relative bg-[#9E2424] text-white">
        <BrushDivider fill="#FFF6DE" flip className="-mb-1" />
        <div className="wrap grid gap-5 py-12 sm:py-16 md:grid-cols-3">
          {pillars.map((p) => (
            <div key={p.title} className="rounded-3xl bg-[#641919] p-6 shadow-xl sm:p-7">
              <span className={`mb-5 grid size-12 place-items-center rounded-2xl ${p.accent}`}>
                <Icon name={p.icon} size={22} />
              </span>
              <h3 className="font-display text-2xl uppercase">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#FFF6DE]/85">{p.body}</p>
            </div>
          ))}
        </div>
        <BrushDivider fill="#FFF6DE" className="-mt-1" />
      </section>

      <section className="wrap py-12 sm:py-16">
        <div className="flex flex-col gap-5 rounded-3xl bg-[#F28C28] p-7 text-white shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="eyebrow mb-2 text-[#FFF6DE]">Visitor Support</p>
            <h2 className="display-bold text-2xl sm:text-4xl">Questions about the food ground?</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button to="/contact" tone="mustard" iconRight="arrow">
              Contact &amp; Venue
            </Button>
            <Button to="/map" tone="crimson" icon="map">
              Open Ground Map
            </Button>
          </div>
        </div>
        <SampleNotice className="mt-6" />
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-fest p-4">
      <dt className="eyebrow text-[#D94332]">{label}</dt>
      <dd className="mt-1 font-display text-2xl uppercase text-[#241A16]">{value}</dd>
    </div>
  );
}
