import hero from "@/assets/hero.jpg";
import { auctionInfo, festival, prohibitedGames, stalls } from "@/data";
import { Icon, type IconName } from "@/components/ui/Icon";
import { BrushDivider, Button, PageHeader, SampleNotice } from "@/components/ui/primitives";

export default function About() {
  const pillars: { icon: IconName; title: string; body: string; accent: string }[] = [
    {
      icon: "fork",
      title: "Fete – Food & Games",
      body: "152 total stall slots across 45 official Food categories and 25 approved Game categories (with strict prohibited-game rules).",
      accent: "bg-[var(--primary)] text-white",
    },
    {
      icon: "sparkle",
      title: "Sports, Culturals & Creo",
      body: "23 athletic sports tournaments, 5 cultural stage showcases, and 9 creative Creo competitions across three festival days.",
      accent: "bg-[#F28C28] text-white",
    },
    {
      icon: "map",
      title: "Guided Navigation & AI",
      body: "Interactive 152-stall ground map and Gemini-powered AI concierge answering stalls, auction rules, categories, and routes.",
      accent: "bg-[var(--gold)] text-[var(--text)]",
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow={festival.event}
        title={
          <>
            COLOURS <span className="text-[var(--gold)]">’27</span> · ADITYA UNIVERSITY
          </>
        }
      >
        {festival.dates} at {festival.venue} — Expecting {festival.expectedParticipation}.
      </PageHeader>

      <section className="wrap grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="eyebrow mb-2 text-[var(--primary)]">Official National Youth Festival</p>
          <h2 className="display-bold text-3xl text-[var(--text)] sm:text-4xl">
            Where 50,000+ youth aspirants gather at Aditya University, Surampalem.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            Spanning Fete Food Stalls, Fete Game Stalls, Sports, Culturals, and Creo, COLOURS 2027 unites campus innovation, culinary culture, competitions, and seamless mobile planning.
          </p>

          <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Fact label="Dates" value="7–9 Jan 2027" />
            <Fact label="Aspirants" value="50,000" />
            <Fact label="Stall System" value={String(stalls.length)} />
            <Fact label="Sections" value="5 Divisions" />
          </dl>
        </div>

        <div className="overflow-hidden rounded-3xl border-4 border-white shadow-[0_24px_48px_-18px_rgba(100,25,25,0.28)]">
          <img src={hero} alt="COLOURS 2027 festival evening" className="aspect-[4/3] w-full object-cover" />
        </div>
      </section>

      <section className="relative bg-[var(--primary)] text-white">
        <BrushDivider fill="#FFF6DE" flip className="-mb-1" />
        <div className="wrap grid gap-5 py-12 sm:py-16 md:grid-cols-3">
          {pillars.map((p) => (
            <div key={p.title} className="rounded-3xl bg-[var(--primary)] p-6 shadow-xl sm:p-7">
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

      {/* Official Food & Game Auction Information */}
      <section id="auction" className="wrap py-12 sm:py-16">
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-lg sm:p-10">
          <p className="eyebrow text-[var(--primary)]">Official Auction Guidelines</p>
          <h2 className="display-bold mt-1 text-3xl text-[var(--text)] sm:text-4xl">
            Food &amp; Game Stall Auction Rules
          </h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            <strong>Auction Dates:</strong> {auctionInfo.dates} · <strong>Venue:</strong> {auctionInfo.venue}
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-[var(--bg)] p-5 sm:p-6">
              <h3 className="font-display text-xl uppercase text-[var(--primary)]">Eligibility</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--text)]">
                {auctionInfo.eligibility.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Icon name="check" size={16} className="mt-0.5 shrink-0 text-[#2E7D32]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 rounded-xl border border-[var(--primary)]/30 bg-[var(--surface)] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">Official Auction Contacts</p>
                <div className="mt-2 space-y-1 text-sm font-semibold text-[var(--text)]">
                  {auctionInfo.contacts.map((c) => (
                    <p key={c.name}>
                      {c.name}: <span className="text-[var(--primary)]">{c.phone}</span>
                    </p>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-[var(--primary)]/10 p-3.5 text-xs text-[var(--text)]">
                <strong className="text-[var(--primary)]">Prohibited Games Notice:</strong>{" "}
                {prohibitedGames.join(", ")} are barred from auction bidding and stall allocation.
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg)] p-5 sm:p-6">
              <h3 className="font-display text-xl uppercase text-[var(--primary)]">Rules &amp; Conditions</h3>
              <ol className="mt-3 space-y-2.5 text-sm text-[var(--text)]">
                {auctionInfo.rules.map((rule, idx) => (
                  <li key={rule} className="flex items-start gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap pb-14">
        <div className="flex flex-col gap-5 rounded-3xl bg-[#F28C28] p-7 text-white shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="eyebrow mb-2 text-[#FFF6DE]">Visitor Support</p>
            <h2 className="display-bold text-2xl sm:text-4xl">Explore 152 stalls, events &amp; navigation</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button to="/sports" tone="mustard" iconRight="arrow">
              Sports, Culturals &amp; Creo
            </Button>
            <Button to="/map" tone="crimson" icon="map">
              Open 152-Stall Map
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
      <dt className="eyebrow text-[var(--primary)]">{label}</dt>
      <dd className="mt-1 font-display text-2xl uppercase text-[var(--text)]">{value}</dd>
    </div>
  );
}
