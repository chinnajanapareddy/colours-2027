import { festival } from "@/data";
import { Icon } from "@/components/ui/Icon";
import { Button, PageHeader } from "@/components/ui/primitives";

export default function Contact() {
  return (
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader
        eyebrow="Venue & Support"
        title={
          <>
            CONTACT &amp; <span className="text-[#F5B82E]">CAMPUS INFO</span>
          </>
        }
      >
        The organising committee’s official helpdesk details are published here as they are confirmed.
      </PageHeader>

      <section className="wrap grid gap-5 py-10 sm:py-14 md:grid-cols-2">
        <div className="card-fest p-6 sm:p-7">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-[#D94332]/12 text-[#D94332]">
            <Icon name="mail" size={22} />
          </span>
          <h2 className="font-display text-2xl uppercase">Official Committee Email</h2>
          <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#FFF6DE] px-3 py-1 text-xs font-semibold text-[#78665A]">
            <Icon name="clock" size={13} /> To be confirmed by organisers
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#78665A]">
            Official helpdesk addresses will be published here once confirmed by Aditya University.
          </p>
        </div>

        <div className="card-fest p-6 sm:p-7">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-[#F28C28]/15 text-[#F28C28]">
            <Icon name="pin" size={22} />
          </span>
          <h2 className="font-display text-2xl uppercase">Festival Ground</h2>
          <p className="mt-2 font-bold text-[#241A16]">{festival.venue}</p>
          <p className="mt-1 text-sm text-[#78665A]">
            {festival.dates} · {festival.event}
          </p>
          <Button to="/map" tone="tomato" size="sm" className="mt-5" iconRight="arrow">
            Open Ground Map
          </Button>
        </div>
      </section>
    </div>
  );
}
