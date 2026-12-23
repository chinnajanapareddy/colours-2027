import { PlusIcon } from "@phosphor-icons/react";
import { DIRECTIONS, FAQ, HELPLINE, JOURNEYS } from "@/data/content";
import { ButtonLink, Title } from "./ui";

const FURTHEST = Math.max(...JOURNEYS.map((j) => j.km));

export function Visit() {
  return (
    <section id="visit" aria-labelledby="visit-title" className="px-4 py-16 md:px-8 md:py-28">
      <div className="mb-8 md:mb-14">
        <Title>
          <span id="visit-title">Getting here</span>
        </Title>
      </div>
      <div className="grid gap-x-14 gap-y-16 lg:grid-cols-2">
        <div>
          <p className="max-w-[32rem] text-xl leading-snug md:text-2xl md:leading-snug">Aditya University is in Surampalem, Kakinada district, on the ADB Road between Kakinada and Rajahmundry.</p>
          <ul className="mt-8 space-y-6">
            {JOURNEYS.map((j) => (
              <li key={j.place}>
                <div className="flex items-center gap-3">
                  <span className="h-2.5 bg-ink" style={{ width: `${(j.km / FURTHEST) * 72}%` }} aria-hidden="true" />
                  <span className="text-3xl leading-none font-semibold font-stretch-85%">{j.km} km</span>
                </div>
                <p className="mt-2 leading-snug">
                  <span className="font-semibold">{j.place}</span>
                  <span className="block text-mute">{j.how}</span>
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-2">
            <ButtonLink href={DIRECTIONS} target="_blank" rel="noreferrer">
              Open in Google Maps
            </ButtonLink>
            <ButtonLink look="line" href={HELPLINE.href}>
              Call {HELPLINE.label}
            </ButtonLink>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-2xl font-semibold">Before you come</h3>
          {FAQ.map((f) => (
            <details key={f.q} className="group border-t border-line last:border-b" name="faq">
              <summary className="flex list-none items-center justify-between gap-6 py-4 text-lg leading-snug font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <PlusIcon size={18} weight="bold" className="shrink-0 transition-transform duration-300 group-open:rotate-45" />
              </summary>
              <p className="max-w-[36rem] pb-5 leading-snug text-mute">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
