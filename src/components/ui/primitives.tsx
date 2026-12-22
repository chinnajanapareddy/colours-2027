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
  tomato: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
  mustard: "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)]",
  orange: "bg-[var(--orange)] text-white hover:brightness-105",
  crimson: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
  burgundy: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
  cream: "bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)] hover:brightness-95",
  white: "glass-chip text-[var(--text)] hover:brightness-98",
  ghost: "bg-white/15 text-white border border-white/30 hover:bg-white/25 backdrop-blur-md",
  // Unified Festival Warm + Liquid Glass aliases (zero purple/blue)
  green: "bg-[var(--success)] text-white hover:brightness-105",
  forest: "bg-[var(--success)] text-white hover:brightness-105",
  gold: "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)]",
  navy: "bg-[#191615] text-white hover:bg-[#352E2C]",
  ivory: "bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]",
  dark: "bg-[#191615] text-white hover:bg-[#352E2C]",
  lime: "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)]",
  pink: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
  ink: "bg-[#191615] text-white hover:bg-[#352E2C]",
  cobalt: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
  tangerine: "bg-[var(--orange)] text-white hover:brightness-105",
  violet: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]",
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
    "tap btn-sweep group inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold leading-none whitespace-nowrap transition-all duration-200",
    "disabled:cursor-not-allowed disabled:opacity-50",
    shadow === "soft" && "shadow-[0_2px_8px_rgba(104,27,44,0.12)]",
    shadow === "ink" && "shadow-[0_2px_8px_rgba(25,22,21,0.16)]",
    size === "sm" && "min-h-11 px-4 text-xs tracking-wide",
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
  tone = "burgundy",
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
        "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-all duration-150 active:scale-95",
        active
          ? cn(TONES[tone], "shadow-sm")
          : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)]",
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
          <p           className={cn("eyebrow mb-1.5", tone === "cream" ? "text-white/75" : "text-[var(--primary)]")}>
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

/* ───────── Editorial page header ───────── */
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
    <header className="border-b border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]">
      <div className="wrap pb-7 pt-7 sm:pb-10 sm:pt-10">
        <p className="eyebrow mb-2">{eyebrow}</p>
        <h1 className="display-bold max-w-4xl text-3xl leading-tight text-[var(--text)] sm:text-5xl">{title}</h1>
        {children && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)] sm:mt-4 sm:text-base">{children}</p>}
        {sticker && <div className="mt-4">{sticker}</div>}
      </div>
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
    <div className="card-fest mx-auto flex max-w-md flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="font-serif text-2xl font-bold text-[var(--text)]">{title}</h3>
      {body && <p className="mt-2 text-sm text-[var(--text-muted)]">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card-fest mx-auto flex max-w-md flex-col items-center border-[var(--primary)]/30 px-6 py-10 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--primary)]">
        <Icon name="alert" size={24} />
      </span>
      <h3 className="font-serif text-2xl font-bold text-[var(--text)]">{title}</h3>
      {body && <p className="mt-2 text-sm text-[var(--text-muted)]">{body}</p>}
      {onRetry && (
        <Button tone="burgundy" className="mt-5" icon="refresh" onClick={onRetry}>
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
    <div className={cn("flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-muted)]", className)}>
      <Icon name="info" size={16} className="mt-0.5 shrink-0 text-[var(--orange)]" />
      <p>
        Stall names, menus, prices and positions shown are <strong className="font-semibold text-[var(--text)]">sample data pending organiser verification</strong>.
      </p>
    </div>
  );
}

/* ───────── Brand Logo (Aditya University emblem + COLOURS ’27) ───────── */
export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap", compact ? "gap-1.5" : "gap-2.5")}>
      <img
        src={adityaLogo}
        alt="Aditya University"
        className={cn("w-auto shrink-0 object-contain", compact ? "h-[18px] min-[390px]:h-5" : "h-9")}
      />
      <span className={cn("w-px shrink-0", light ? "bg-white/25" : "bg-[var(--border)]", compact ? "h-3.5" : "h-6")} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-serif font-bold tracking-wide",
            light ? "text-white" : "text-[var(--text)]",
            compact ? "text-xs min-[390px]:text-sm" : "text-base sm:text-lg",
          )}
        >
          COLOURS <span className={light ? "text-[#E3BA66]" : "text-[var(--primary)]"}>’27</span>
        </span>
        {!compact && (
          <span className={cn("mt-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.22em]", light ? "text-white/75" : "text-[var(--text-muted)]")}>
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
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text)]">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-[var(--primary)]">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:border-[var(--primary)] focus:outline-none";
