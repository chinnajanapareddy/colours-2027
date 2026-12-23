import { CheckIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { motion, useMotionTemplate, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import type { FestEvent } from "@/data/events";
import { PLACE } from "@/data/places";
import { STRAND, tint, type StrandId } from "@/data/strands";
import { useFestival } from "@/lib/festival";
import { clock, dayName } from "@/lib/time";
import { cn } from "@/utils/cn";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-[3px] font-semibold whitespace-nowrap transition-colors duration-200 disabled:opacity-40";
const buttonLook = {
  ink: "bg-ink text-white hover:bg-soot",
  line: "border border-ink/25 text-ink hover:border-ink",
  paper: "bg-white text-ink hover:bg-mist",
  ghost: "border border-current/40 hover:border-current",
};
const buttonSize = { md: "h-12 px-5", sm: "h-10 px-3.5 text-base" };

interface Look {
  look?: keyof typeof buttonLook;
  size?: keyof typeof buttonSize;
}

export function Button({ look = "ink", size = "md", className, ...rest }: Look & ComponentProps<"button">) {
  return <button type="button" className={cn(buttonBase, buttonLook[look], buttonSize[size], className)} {...rest} />;
}

export function ButtonLink({ look = "ink", size = "md", className, ...rest }: Look & ComponentProps<"a">) {
  return <a className={cn(buttonBase, buttonLook[look], buttonSize[size], className)} {...rest} />;
}

export function Swatch({ strand, className }: { strand: StrandId; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-3 shrink-0", className)} style={{ background: STRAND[strand].hex }} />;
}

/** Section title. It arrives condensed and opens up to full width as you scroll to it. */
export function Title({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.98", "start 0.5"] });
  const width = useTransform(scrollYProgress, [0, 1], [75, 122]);
  const fontStretch = useMotionTemplate`${width}%`;
  return (
    <motion.h2 ref={ref} className={cn("text-title whitespace-nowrap", className)} style={{ fontStretch: still ? "122%" : fontStretch }}>
      {children}
    </motion.h2>
  );
}

export const pexelsUrl = (id: number, w: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

/** Stock photograph. If it cannot load, the coloured block behind it simply stays. */
export function Photo({ id, alt, sizes = "100vw", className, style }: { id: number; alt: string; sizes?: string; className?: string; style?: React.CSSProperties }) {
  return (
    <img
      src={pexelsUrl(id, 1200)}
      srcSet={[480, 800, 1200, 1800].map((w) => `${pexelsUrl(id, w)} ${w}w`).join(", ")}
      sizes={sizes}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
      className={cn("size-full object-cover", className)}
      style={style}
    />
  );
}

/** The square marks printed on every food label in India. */
export function VegMark({ veg, className }: { veg: boolean; className?: string }) {
  const c = veg ? "#0a7d38" : "#8c3b1b";
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4 shrink-0", className)} role="img" aria-label={veg ? "Vegetarian" : "Contains egg, meat or fish"}>
      <rect x="0.9" y="0.9" width="14.2" height="14.2" fill="#fff" stroke={c} strokeWidth="1.7" />
      {veg ? <circle cx="8" cy="8" r="3.7" fill={c} /> : <path d="M8 3.9l4.4 7.7H3.6z" fill={c} />}
    </svg>
  );
}

export function AddButton({ event, className }: { event: FestEvent; className?: string }) {
  const { hasEvent, toggleEvent } = useFestival();
  const on = hasEvent(event.id);
  return (
    <button
      type="button"
      onClick={() => toggleEvent(event.id)}
      aria-pressed={on}
      aria-label={on ? `Remove ${event.title} from your plan` : `Add ${event.title} to your plan`}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-[3px] border transition-colors duration-200",
        on ? "border-transparent bg-(--c) text-(--on)" : "border-line text-ink hover:border-ink",
        className,
      )}
      style={tint(event.strand)}
    >
      {on ? <CheckIcon size={18} weight="bold" /> : <PlusIcon size={18} weight="bold" />}
    </button>
  );
}

export const placeLine = (e: FestEvent) => `${PLACE[e.place].name}${e.room ? ` ${e.room}` : ""}`;

/** One event in a list: time, name, place and a button to keep it. */
export function EventRow({ event, withDay = false }: { event: FestEvent; withDay?: boolean }) {
  const { openEvent } = useFestival();
  return (
    <div className="flex items-start gap-3 py-3">
      <button type="button" onClick={() => openEvent(event.id)} className="group flex min-w-0 flex-1 gap-3 text-left">
        <span className="w-[4.1rem] shrink-0 pt-px font-semibold font-stretch-80% whitespace-nowrap">{clock(event.start)}</span>
        <Swatch strand={event.strand} className="mt-[0.42rem]" />
        <span className="min-w-0">
          <span className="block leading-snug font-semibold decoration-2 underline-offset-4 group-hover:underline">{event.title}</span>
          <span className="block text-[0.9375rem] leading-snug text-mute">
            {withDay ? `${dayName(event.day)}, until ` : "Until "}
            {clock(event.end)} at {placeLine(event)}
          </span>
        </span>
      </button>
      <AddButton event={event} />
    </div>
  );
}

/** Native dialog that slides in from the right, or up from the bottom on phones. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-lenis-prevent
      className="sheet fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain bg-white p-0 md:top-0 md:right-0 md:left-auto md:h-dvh md:max-h-none md:w-[30rem]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-[3px] bg-white text-ink hover:bg-mist"
      >
        <XIcon size={20} weight="bold" />
      </button>
      {children}
    </dialog>
  );
}
