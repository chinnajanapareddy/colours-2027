import { useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useCallback, useRef } from "react";
import adityaLogo from "@/assets/aditya-logo.png";
import { HELPLINE, OFFICIAL } from "@/data/content";
import { STRANDS } from "@/data/strands";
import { useApp } from "@/lib/appContext";
import { Link } from "@/lib/router";
import { Glyph } from "./Glyph";

const LINKS = [
  { to: "/events", label: "Events" },
  { to: "/food", label: "Food & Stalls" },
  { to: "/offers", label: "Food Offers" },
  { to: "/games", label: "Mini-Games" },
  { to: "/diaries", label: "Daily Diaries" },
  { to: "/map", label: "Map" },
  { to: "/my-plan", label: "My Plan" },
  { to: "/ask", label: "Ask COLOURS AI" },
  { to: "/login", label: "Sign in" },
];

export function Footer() {
  const { bundle } = useApp();
  const row = useRef<HTMLDivElement>(null);
  const hovering = useRef(false);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: row, offset: ["start end", "end end"] });

  const swell = useCallback((at: number) => {
    const cells = row.current?.children;
    if (!cells) return;
    for (let i = 0; i < cells.length; i++) {
      const d = (i + 0.5) / cells.length - at;
      (cells[i] as HTMLElement).style.flexGrow = String(0.55 + 2.6 * Math.exp((-d * d) / 0.022));
    }
  }, []);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (!hovering.current && !still) swell(-0.1 + v * 0.95);
  });

  return (
    <footer className="pb-20 lg:pb-0">
      <div
        ref={row}
        aria-hidden="true"
        className="flex h-[32svh] min-h-56 md:h-[46svh]"
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || still) return;
          hovering.current = true;
          const r = e.currentTarget.getBoundingClientRect();
          swell((e.clientX - r.left) / r.width);
        }}
        onPointerLeave={() => {
          hovering.current = false;
        }}
      >
        {STRANDS.map((s) => (
          <span
            key={s.id}
            className="flex min-w-0 grow basis-0 items-end px-[3px] pb-4 transition-[flex-grow] duration-500 ease-out [--sw:9px] md:px-2 md:pb-6 md:[--sw:clamp(20px,2.4vw,42px)]"
            style={{ background: s.hex, color: s.on }}
          >
            <span className="glyph-box block h-3/5 w-full">
              <Glyph ch={s.letter} />
            </span>
          </span>
        ))}
      </div>

      <div className="grid gap-x-10 gap-y-10 bg-ink px-4 pt-12 pb-10 text-white md:px-8 md:pt-16 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[clamp(2rem,4vw,3.75rem)] leading-[1.1] font-semibold tracking-tight">
            COLOURS ’27
          </p>
          <p className="mt-1 text-xl text-white/75">
            {bundle?.festival?.dates ? `See you in the colours. ${bundle.festival.dates}.` : "See you in the colours. 7 to 9 January 2027."}
          </p>
        </div>
        <ul className="grid grid-cols-2 content-start gap-x-6">
          {LINKS.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className="inline-block py-1.5 font-medium underline-offset-4 hover:underline">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <address className="space-y-3 leading-snug not-italic">
          <img src={adityaLogo} alt="Aditya University" className="h-9 w-auto object-contain" />
          <p>{bundle?.festival?.venue || "Aditya University, Surampalem, Andhra Pradesh"}</p>
          <p>
            <a href={HELPLINE.href} className="inline-block py-1 underline-offset-4 hover:underline">
              {HELPLINE.label}
            </a>
            <br />
            <a href={OFFICIAL} target="_blank" rel="noreferrer" className="inline-block py-1 underline underline-offset-4">
              Official university portal
            </a>
          </p>
        </address>
        <p className="border-t border-white/20 pt-5 text-[0.9375rem] leading-snug text-white/70 lg:col-span-3">
          COLOURS ’27 · {bundle?.festival?.institution || "Aditya University"} · Live festival data from PostgreSQL &amp; Central Events API.
        </p>
      </div>
    </footer>
  );
}
