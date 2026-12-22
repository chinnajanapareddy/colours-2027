import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView } from "framer-motion";
import { cn } from "@/utils/cn";

type GlassVariant = "light" | "white" | "dark" | "burgundy" | "chip";

export function GlassSurface({
  variant = "white",
  className,
  children,
}: {
  variant?: GlassVariant;
  className?: string;
  children: ReactNode;
}) {
  const cls =
    variant === "dark"
      ? "glass-dark text-[var(--text)]"
      : variant === "burgundy"
        ? "glass-burgundy text-white"
        : variant === "light"
          ? "glass-light text-[var(--text)]"
          : variant === "chip"
            ? "glass-chip text-[var(--text)]"
            : "glass-white text-[var(--text)]";

  return <div className={cn("relative overflow-hidden", cls, className)}>{children}</div>;
}

export function TypingDots({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)} aria-label="AI is typing">
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
    </span>
  );
}

/**
 * Framer Motion scroll-triggered reveal animation (respects prefers-reduced-motion via MotionConfig).
 */
export function Reveal({
  children,
  delayMs = 0,
  className,
}: {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.45, delay: delayMs / 1000, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth viewport-triggered numeric counter using Framer Motion.
 */
export function AnimatedCounter({
  value,
  suffix = "",
  duration = 1.1,
}: {
  value: number;
  suffix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    const ctrl = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => ctrl.stop();
  }, [inView, value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

/**
 * Morphing 3-bar hamburger icon that smoothly transforms into an X close icon.
 */
export function HamburgerMorph({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
      <motion.line
        x1="4"
        x2="20"
        initial={false}
        animate={open ? { y1: 12, y2: 12, rotate: 45 } : { y1: 6.5, y2: 6.5, rotate: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "12px 12px" }}
      />
      <motion.line
        x1="4"
        x2="20"
        y1="12"
        y2="12"
        initial={false}
        animate={open ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.16 }}
        style={{ transformOrigin: "12px 12px" }}
      />
      <motion.line
        x1="4"
        x2="20"
        initial={false}
        animate={open ? { y1: 12, y2: 12, rotate: -45 } : { y1: 17.5, y2: 17.5, rotate: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "12px 12px" }}
      />
    </svg>
  );
}


/* Reusable Liquid Glass Component System */
export function GlassHeader({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("glass-surface relative overflow-hidden rounded-full", className)}>
      {children}
    </div>
  );
}

export function GlassNavigation({ className, children, label = "Navigation" }: { className?: string; children: ReactNode; label?: string }) {
  return (
    <nav aria-label={label} className={cn("flex items-center gap-1", className)}>
      {children}
    </nav>
  );
}

export function GlassCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("glass-surface rounded-3xl p-4 sm:p-5", className)}>
      {children}
    </div>
  );
}

export function GlassSearch({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("glass-surface flex items-center gap-2 rounded-full p-1.5", className)}>
      {children}
    </div>
  );
}

export function GlassModal({ className, children, label }: { className?: string; children: ReactNode; label: string }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className={cn("glass-surface rounded-3xl p-6", className)}>
      {children}
    </div>
  );
}

export function GlassDrawer({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("glass-surface flex flex-col overflow-y-auto rounded-3xl p-5", className)}>
      {children}
    </div>
  );
}

export function GlassBottomNavigation({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <nav aria-label="Primary" className={cn("glass-surface fixed inset-x-2.5 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-full p-1 lg:hidden", className)}>
      {children}
    </nav>
  );
}

export function GlassFloatingButton({
  className,
  children,
  onClick,
  label,
}: {
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn("tap glass-surface grid size-10 place-items-center rounded-full transition hover:scale-105", className)}
    >
      {children}
    </button>
  );
}

export function GlassFilterBar({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("glass-surface flex flex-col gap-2.5 rounded-3xl p-3.5", className)}>
      {children}
    </div>
  );
}
