import { STRANDS } from "@/data/strands";
import { LETTER_PATHS, WORD, type Letter } from "@/lib/letters";
import { cn } from "@/utils/cn";

/** One elastic letter. Fills its box; the parent sets --sw and uses glyph-box. */
export function Glyph({ ch }: { ch: Letter }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="block size-full overflow-visible">
      <path
        d={LETTER_PATHS[ch]}
        fill="none"
        stroke="currentColor"
        strokeLinecap="square"
        strokeLinejoin="miter"
        vectorEffect="non-scaling-stroke"
        style={{ strokeWidth: "var(--sw)" }}
      />
    </svg>
  );
}

/** COLOURS ’27 at logo size. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex h-[18px] gap-[3px] [--sw:3.4px] md:h-5 md:[--sw:3.8px]", className)} aria-hidden="true">
      {WORD.map((ch, i) => (
        <span key={i} className="glyph-box h-full w-[13px] md:w-[15px]">
          <Glyph ch={ch} />
        </span>
      ))}
      <span className="ml-1 h-[6px] w-(--sw) bg-current" />
      <span className="glyph-box h-full w-[12px] md:w-[14px]">
        <Glyph ch="2" />
      </span>
      <span className="glyph-box h-full w-[12px] md:w-[14px]">
        <Glyph ch="7" />
      </span>
    </span>
  );
}

/** A plan as seven bars. Each bar grows with the time given to that strand. */
export function MixBars({ mix, className }: { mix: number[]; className?: string }) {
  const total = mix.reduce((a, b) => a + b, 0);
  return (
    <span className={cn("inline-flex h-4 w-12 gap-[2px]", className)} aria-hidden="true">
      {STRANDS.map((s, i) => (
        <span
          key={s.id}
          className="h-full basis-0 transition-[flex-grow,background-color] duration-700 ease-widen"
          style={{
            flexGrow: total ? 0.3 + (mix[i] / total) * 7 : 1,
            backgroundColor: total === 0 || mix[i] ? s.hex : "var(--color-line)",
          }}
        />
      ))}
    </span>
  );
}
