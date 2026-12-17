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
      ? "glass-dark text-white"
      : variant === "burgundy"
        ? "glass-burgundy text-white"
        : variant === "light"
          ? "glass-light text-[#17151B]"
          : variant === "chip"
            ? "glass-chip text-[#17151B]"
            : "glass-white text-[#17151B]";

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
