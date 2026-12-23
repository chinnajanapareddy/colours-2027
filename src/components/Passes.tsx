import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { OFFICIAL, PASSES, type Pass } from "@/data/content";
import { STRANDS } from "@/data/strands";
import { DAYS, type Day } from "@/lib/time";
import { cn } from "@/utils/cn";
import { ButtonLink, Title } from "./ui";

const DAY_COLOURS = ["#c22770", "#1848c6", "#f16110"];
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** One band for a day, three for the festival, ten for a crew. */
function Bands({ pass, day }: { pass: Pass; day: Day }) {
  const colours = pass.id === "day" ? [DAY_COLOURS[day - 1]] : pass.id === "three" ? DAY_COLOURS : Array.from({ length: 10 }, (_, i) => STRANDS[i % 7].hex);
  return (
    <div className="flex h-24 gap-1 md:h-36" aria-hidden="true">
      {colours.map((c, i) => (
        <span key={i} className="flex-1 transition-colors duration-500" style={{ background: c }} />
      ))}
    </div>
  );
}

function PassCard({ pass, wide, onFocus }: { pass: Pass; wide: boolean; onFocus: () => void }) {
  const [day, setDay] = useState<Day>(3);
  const [count, setCount] = useState(1);
  const total = pass.price * count;
  const noun = pass.id === "crew" ? (count === 1 ? "crew" : "crews") : count === 1 ? "pass" : "passes";
  const step = "grid size-11 place-items-center transition-colors hover:bg-line disabled:opacity-35";
  return (
    <article
      onPointerEnter={(e) => e.pointerType === "mouse" && onFocus()}
      onFocus={onFocus}
      className="flex min-w-0 flex-col transition-[flex-grow] duration-[800ms] ease-widen lg:basis-0"
      style={{ flexGrow: wide ? 1.5 : 1 }}
    >
      <Bands pass={pass} day={day} />
      <div className="mt-5 flex flex-1 flex-col">
        <h3 className="text-2xl leading-tight font-semibold">{pass.name}</h3>
        <p className="mt-2 text-[clamp(4.25rem,6.6vw,7rem)] leading-[0.86] font-semibold tracking-[-0.04em] transition-[font-stretch] duration-[800ms] ease-widen" style={{ fontStretch: wide ? "118%" : "80%" }}>
          {rupees(pass.price)}
        </p>
        <p className="mt-4 text-lg leading-snug">{pass.line}</p>

        {pass.id === "day" && (
          <div role="group" aria-label="Which day" className="mt-4 flex gap-1.5">
            {DAYS.map((d) => (
              <button
                key={d.n}
                type="button"
                aria-pressed={d.n === day}
                onClick={() => setDay(d.n)}
                className={cn("h-11 basis-0 rounded-[3px] font-semibold transition-[flex-grow,background-color,color] duration-500 ease-widen", d.n === day ? "bg-ink text-white" : "bg-mist hover:bg-line")}
                style={{ flexGrow: d.n === day ? 1.9 : 1 }}
              >
                {d.n === day ? d.long : d.short}
              </button>
            ))}
          </div>
        )}

        <ul className="mt-5 mb-6">
          {pass.includes.map((line) => (
            <li key={line} className="border-t border-line py-2 leading-snug">
              {line}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-wrap gap-2">
          <div className="flex h-12 items-center rounded-[3px] bg-mist">
            <button type="button" className={step} onClick={() => setCount((n) => Math.max(1, n - 1))} disabled={count === 1} aria-label={`One fewer ${pass.name} pass`}>
              <MinusIcon size={16} weight="bold" />
            </button>
            <span className="w-7 text-center font-semibold" aria-live="polite">
              {count}
            </span>
            <button type="button" className={step} onClick={() => setCount((n) => Math.min(20, n + 1))} disabled={count === 20} aria-label={`One more ${pass.name} pass`}>
              <PlusIcon size={16} weight="bold" />
            </button>
          </div>
          <ButtonLink href={OFFICIAL} target="_blank" rel="noreferrer" className="flex-1">
            Book {count} {noun}, {rupees(total)}
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}

export function Passes() {
  const [wide, setWide] = useState<Pass["id"]>("three");
  return (
    <section id="passes" aria-labelledby="passes-title" className="px-4 py-16 md:px-8 md:py-28">
      <div className="mb-10 md:mb-14">
        <Title>
          <span id="passes-title">Get your pass</span>
        </Title>
        <p className="mt-4 max-w-[34rem] text-lg leading-snug text-mute md:mt-6 md:text-xl md:leading-snug">A pass lets you watch everything. If you want to compete, you register for each event separately on the official portal.</p>
      </div>
      <div className="flex flex-col gap-14 lg:flex-row lg:gap-8">
        {PASSES.map((p) => (
          <PassCard key={p.id} pass={p} wide={wide === p.id} onFocus={() => setWide(p.id)} />
        ))}
      </div>
    </section>
  );
}
