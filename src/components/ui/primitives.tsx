import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils/cn";
import { Link } from "@/lib/router";
import { Icon, type IconName } from "./Icon";
import { DATA_VERIFIED, type Diet } from "@/data";
import adityaLogo from "@/assets/aditya-logo.png";

/* ───────── Button ───────── */
export type Tone =
  | "tomato"
  | "mustard"
  | "orange"
  | "crimson"
  | "burgundy"
  | "cream"
  | "white"
  | "ghost"
  | "green"
  | "gold"
  | "navy"
  | "ivory"
  | "forest"
  | "dark"
  | "lime"
  | "pink"
  | "ink"
  | "cobalt"
  | "tangerine"
  | "violet";

const TONES: Record<Tone, string> = {
  tomato: "bg-gradient-to-r from-[#E94336] to-[#F0449B] text-white hover:brightness-110",
  mustard: "bg-[#FFC928] text-[#17151B] hover:bg-[#ffd44d]",
  orange: "bg-[#FF8A25] text-white hover:bg-[#f07d18]",
  crimson: "bg-[#65152D] text-white hover:bg-[#7b1a37]",
  burgundy: "bg-[#65152D] text-white hover:bg-[#521024]",
  cream: "bg-[#FFF8E9] text-[#17151B] hover:bg-white",
  white: "glass-chip text-[#17151B] hover:bg-white",
  ghost: "bg-white/14 text-white border border-white/30 hover:bg-white/22 backdrop-blur-md",
  // Legacy aliases mapped cleanly to new Liquid Glass + Gen Z Festival palette
  green: "bg-gradient-to-r from-[#E94336] to-[#F0449B] text-white hover:brightness-110",
  forest: "bg-[#65152D] text-white hover:bg-[#7b1a37]",
  gold: "bg-[#FFC928] text-[#17151B] hover:bg-[#ffd44d]",
  navy: "bg-[#17151B] text-white hover:bg-[#26222C]",
  ivory: "bg-[#FFF8E9] text-[#17151B] hover:bg-white",
  dark: "bg-[#17151B] text-white hover:bg-[#26222C]",
  lime: "bg-[#FFC928] text-[#17151B] hover:bg-[#ffd44d]",
  pink: "bg-[#F0449B] text-white hover:brightness-110",
  ink: "bg-[#17151B] text-white hover:bg-[#26222C]",
  cobalt: "bg-[#4263EB] text-white hover:brightness-110",
  tangerine: "bg-[#FF8A25] text-white hover:bg-[#f07d18]",
  violet: "bg-[#65152D] text-white hover:bg-[#521024]",
};

interface BtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  to?: string;
  icon?: IconName;
  iconRight?: IconName;
  className?: string;
  block?: boolean;
  shadow?: "ink" | "lime" | "none" | "soft";
}

export function Button({
  tone = "tomato",
  size = "md",
  to,
  icon,
  iconRight,
  className,
  children,
  block,
  shadow = "soft",
  ...rest
}: BtnProps) {
  const cls = cn(
    "tap btn-sweep group inline-flex select-none items-center justify-center gap-2 rounded-full font-bold leading-none whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5",
    "disabled:cursor-not-allowed disabled:opacity-50",
    shadow !== "none" && "shadow-[0_10px_24px_-8px_rgba(101,21,45,0.42)] hover:shadow-[0_16px_30px_-8px_rgba(240,68,155,0.45)]",
    size === "sm" && "min-h-10 px-4 text-xs uppercase tracking-wide",
    size === "md" && "min-h-11 px-5 text-sm",
    size === "lg" && "min-h-12 px-7 text-[0.95rem]",
    TONES[tone],
    block && "w-full",
    className,
  );
  const inner = (
    <>
      {icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === "sm" ? 15 : 17} />}
    </>
  );
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  return (
    <button type="button" className={cls} {...rest}>
      {inner}
    </button>
  );
}

/* ───────── Organic Brush / Torn Edge Divider (Matches Reference) ───────── */
export function BrushDivider({ fill = "#FFF6DE", flip = false, className }: { fill?: string; flip?: boolean; className?: string }) {
  return (
    <div className={cn("pointer-events-none w-full overflow-hidden leading-none", flip && "rotate-180", className)} aria-hidden="true">
      <svg viewBox="0 0 1440 54" preserveAspectRatio="none" className="block h-8 w-full sm:h-12">
        <path
          d="M0,32 C90,12 150,44 240,26 C330,8 410,38 510,22 C610,6 700,42 800,24 C900,6 980,38 1080,20 C1180,4 1280,40 1370,18 L1440,28 L1440,54 L0,54 Z"
          fill={fill}
        />
      </svg>
    </div>
  );
}

/* ───────── Pill Badge ───────── */
export function Sticker({
  children,
  tone = "mustard",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  tilt?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.68rem] font-bold uppercase leading-none tracking-wider",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Honest data-status badge: "Sample" until organisers verify the data. */
export function DataTag({ className }: { className?: string }) {
  return DATA_VERIFIED ? (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-[#F5B82E]/25 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-[#241A16]", className)}>
      <Icon name="check" size={11} stroke={2.8} /> Verified
    </span>
  ) : (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-[#78665A]/12 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-[#78665A]", className)}>
      Sample
    </span>
  );
}

/* ───────── Filter Chip ───────── */
export function Chip({
  active,
  children,
  onClick,
  tone = "tomato",
  className,
  count,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  tone?: Tone;
  className?: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={!!active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-all duration-150 active:scale-95",
        active
          ? cn(TONES[tone], "shadow-sm")
          : "border border-[#241A16]/12 bg-white text-[#241A16]/80 hover:border-[#F28C28] hover:text-[#9E2424]",
        className,
      )}
    >
      {children}
      {count !== undefined && <span className="text-xs opacity-65">{count}</span>}
    </button>
  );
}

/* ───────── Veg / non-veg / egg mark ───────── */
export function DietMark({ diet, withLabel }: { diet: Diet; withLabel?: boolean }) {
  const c = diet === "veg" ? "#2E7D32" : diet === "egg" ? "#D97706" : "#D94332";
  const label = diet === "veg" ? "Veg" : diet === "egg" ? "Egg" : "Non-veg";
  const full = diet === "veg" ? "Vegetarian" : diet === "egg" ? "Contains Egg" : "Non-vegetarian";
  return (
    <span className="inline-flex items-center gap-1.5" title={full}>
      <span className="grid size-4 place-items-center rounded-[4px] border bg-white" style={{ borderColor: c }}>
        <span className="size-2 rounded-full" style={{ background: c }} />
      </span>
      {withLabel ? (
        <span className="text-xs font-semibold">{label}</span>
      ) : (
        <span className="sr-only">{full}</span>
      )}
    </span>
  );
}

/* ───────── Section heading ───────── */
export function SectionHeading({
  eyebrow,
  title,
  action,
  tone = "ink",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  action?: ReactNode;
  tone?: "ink" | "cream";
  className?: string;
}) {
  return (
    <div className={cn("mb-7 flex items-end justify-between gap-4 sm:mb-9", className)}>
      <div>
        {eyebrow && (
          <p className={cn("eyebrow mb-1.5", tone === "cream" ? "text-[#F5B82E]" : "text-[#D94332]")}>
            {eyebrow}
          </p>
        )}
        <h2
          className={cn(
            "display-bold text-3xl sm:text-5xl",
            tone === "cream" ? "text-white" : "text-[#241A16]",
          )}
        >
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

/* ───────── Page header (Deep Crimson/Burgundy Street-Food Canvas + Brush Transition) ───────── */
export function PageHeader({
  eyebrow,
  title,
  children,
  sticker,
}: {
  eyebrow: string;
  title: ReactNode;
  children?: ReactNode;
  tone?: Tone;
  sticker?: ReactNode;
}) {
  return (
    <header className="relative overflow-hidden bg-gradient-to-br from-[#641919] via-[#9E2424] to-[#641919] text-white">
      <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-[#F28C28]/15 blur-2xl" />
      <div className="wrap relative pb-12 pt-8 sm:pb-16 sm:pt-14">
        <p className="eyebrow mb-2 text-[#F5B82E]">{eyebrow}</p>
        <h1 className="display-bold max-w-4xl text-4xl text-white sm:text-6xl">{title}</h1>
        {children && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#FFF6DE]/85 sm:mt-4 sm:text-base">{children}</p>}
        {sticker && <div className="mt-5">{sticker}</div>}
      </div>
      <BrushDivider fill="#FFF6DE" className="-mt-5" />
    </header>
  );
}

/* ───────── States ───────── */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function StallCardSkeleton() {
  return (
    <div className="card-fest overflow-hidden" aria-hidden="true">
      <Skeleton className="aspect-[4/3] rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="h-10 flex-1 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon = "search",
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  icon?: IconName;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-[#241A16]/10 bg-white px-6 py-12 text-center text-[#241A16] shadow-[0_14px_34px_-14px_rgba(100,25,25,0.14)]">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#FFF6DE] text-[#D94332]">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="font-display text-2xl uppercase">{title}</h3>
      {body && <p className="mt-2 text-sm text-[#78665A]">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-[#D94332]/25 bg-white px-6 py-10 text-center text-[#241A16]">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#D94332]/15 text-[#D94332]">
        <Icon name="alert" size={24} />
      </span>
      <h3 className="font-display text-2xl uppercase">{title}</h3>
      {body && <p className="mt-2 text-sm text-[#78665A]">{body}</p>}
      {onRetry && (
        <Button tone="tomato" className="mt-5" icon="refresh" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Banner reminding visitors the dataset isn't verified yet. */
export function SampleNotice({ className }: { className?: string }) {
  if (DATA_VERIFIED) return null;
  return (
    <div className={cn("flex items-start gap-2.5 rounded-2xl border border-[#241A16]/10 bg-white px-4 py-3 text-xs text-[#78665A]", className)}>
      <Icon name="info" size={16} className="mt-0.5 shrink-0 text-[#F28C28]" />
      <p>
        Stall names, menus, prices and positions shown are <strong className="font-semibold text-[#241A16]">sample data pending organiser verification</strong>.
      </p>
    </div>
  );
}

/* ───────── Brand Logo (Aditya University emblem + COLOURS ’27) ───────── */
export function Logo({ compact }: { light?: boolean; compact?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap", compact ? "gap-1.5" : "gap-2.5")}>
      <img
        src={adityaLogo}
        alt="Aditya University"
        className={cn("w-auto shrink-0 object-contain", compact ? "h-[18px] min-[390px]:h-5" : "h-9")}
      />
      <span className={cn("w-px shrink-0 bg-white/25", compact ? "h-3.5" : "h-6")} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display uppercase tracking-wide text-white",
            compact ? "text-[11px] min-[390px]:text-xs" : "text-base sm:text-lg",
          )}
        >
          COLOURS <span className="text-[#F5B82E]">’27</span>
        </span>
        {!compact && (
          <span className="mt-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.22em] text-[#FFF6DE]/75">
            Food Festival
          </span>
        )}
      </span>
    </span>
  );
}

/* ───────── Marquee ───────── */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = (
    <ul className="flex shrink-0 items-center gap-6 pr-6" aria-hidden="true">
      {items.map((t, i) => (
        <li key={i} className="flex items-center gap-6 whitespace-nowrap">
          <span>{t}</span>
          <span className="inline-block size-2 rounded-full bg-[#F5B82E]" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className={cn("overflow-hidden", className)}>
      <div className="flex w-max animate-marquee will-change-transform">
        {row}
        {row}
      </div>
    </div>
  );
}

/* ───────── Form field ───────── */
export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#241A16]">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-[#78665A]">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-[#D94332]">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-xl border border-[#241A16]/15 bg-white px-4 text-sm font-medium text-[#241A16] placeholder:text-[#78665A]/55 focus:border-[#F28C28] focus:outline-none";
