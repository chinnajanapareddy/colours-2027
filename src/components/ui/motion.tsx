import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/utils/cn";
import { Icon, type IconName } from "./Icon";

/**
 * Shared Apple-inspired easing & timing curves.
 * Consistent across every button, card, icon, and drawer in COLOURS '27.
 */
export const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const SPRING_SNAPPY = { type: "spring" as const, stiffness: 460, damping: 32, mass: 0.8 };
export const SPRING_GENTLE = { type: "spring" as const, stiffness: 320, damping: 28, mass: 0.9 };

/**
 * 1. PULSE TO CONFIRM
 * Hook that triggers an immediate confirmation state on tap with automatic reset.
 */
export function useConfirmPulse(durationMs = 1800) {
  const [confirmed, setConfirmed] = useState(false);
  const timerRef = useRef<number | null>(null);

  const trigger = useCallback(() => {
    setConfirmed(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setConfirmed(false), durationMs);
  }, [durationMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { confirmed, trigger };
}

/**
 * 3. CROSSFADE ICONS WITH BLUR
 * Smoothly crossfades between icon states using opacity, scale, and subtle blur.
 */
export function BlurCrossfadeIcon({
  stateKey,
  name,
  size = 16,
  className,
}: {
  stateKey: string;
  name: IconName;
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-flex items-center justify-center">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={stateKey}
          initial={reduce ? false : { opacity: 0, scale: 0.78, filter: "blur(3px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={reduce ? undefined : { opacity: 0, scale: 0.78, filter: "blur(3px)" }}
          transition={{ duration: reduce ? 0.01 : 0.16, ease: EASE_APPLE }}
          className="inline-flex items-center justify-center"
        >
          <Icon name={name} size={size} className={className} />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * 1 + 3. ConfirmActionButton
 * Immediate scale pulse + blur-crossfade checkmark + label swap.
 */
export function ConfirmActionButton({
  idleLabel,
  confirmedLabel = "Added",
  idleIcon = "plus",
  confirmedIcon = "check",
  active = false,
  onAction,
  className,
  size = "sm",
}: {
  idleLabel: string;
  confirmedLabel?: string;
  idleIcon?: IconName;
  confirmedIcon?: IconName;
  active?: boolean;
  onAction: () => void;
  className?: string;
  size?: "sm" | "md";
}) {
  const { confirmed, trigger } = useConfirmPulse(1800);
  const isDone = confirmed || active;

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      animate={confirmed ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={{ duration: 0.22, ease: EASE_APPLE }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        trigger();
        onAction();
      }}
      aria-pressed={isDone}
      className={cn(
        "tap inline-flex select-none items-center justify-center gap-1.5 rounded-full font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2",
        size === "sm" ? "min-h-11 px-4 text-xs" : "min-h-12 px-5 text-sm",
        isDone
          ? "bg-[var(--success)] text-white shadow-[0_4px_14px_rgba(39,132,90,0.28)]"
          : "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] shadow-[0_2px_10px_rgba(134,31,53,0.16)]",
        className,
      )}
    >
      <BlurCrossfadeIcon
        stateKey={isDone ? "done" : "idle"}
        name={isDone ? confirmedIcon : idleIcon}
        size={size === "sm" ? 14 : 16}
      />
      <span>{isDone ? confirmedLabel : idleLabel}</span>
    </motion.button>
  );
}

/**
 * 2. EXPAND THE SAME ELEMENT
 * Smooth in-place progressive expansion without opening unnecessary screens.
 */
export function ExpandablePanel({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={{ duration: reduce ? 0.01 : 0.26, ease: EASE_APPLE }}
          className={cn("overflow-hidden", className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * 4. RUBBER BAND PAST THE EDGE
 * Horizontal scrollable container with subtle elastic resistance at edges without blocking native scroll.
 */
export function RubberBandCarousel({
  children,
  className,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stretch, setStretch] = useState(0);
  const reduce = useReducedMotion();

  const handleTouchEnd = () => {
    if (stretch !== 0) setStretch(0);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (reduce || !ref.current || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const el = ref.current;
    const atStart = el.scrollLeft <= 1 && e.deltaX < 0;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaX > 0;
    if (atStart) {
      setStretch(8);
      window.setTimeout(() => setStretch(0), 140);
    } else if (atEnd) {
      setStretch(-8);
      window.setTimeout(() => setStretch(0), 140);
    }
  };

  return (
    <motion.div
      ref={ref}
      aria-label={ariaLabel}
      onWheel={handleWheel}
      onTouchEnd={handleTouchEnd}
      animate={{ x: reduce ? 0 : stretch }}
      transition={SPRING_SNAPPY}
      className={cn("overscroll-x-contain", className)}
    >
      {children}
    </motion.div>
  );
}

/**
 * 5. REVEAL WITH MASKS
 * Subtle clip-path reveal for photography, banners, and section introductions.
 * Respects prefers-reduced-motion automatically.
 */
export function MaskReveal({
  children,
  className,
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ clipPath: "inset(6% 0% 0% 0% round 1rem)", opacity: 0.25 }}
      whileInView={{ clipPath: "inset(0% 0% 0% 0% round 1rem)", opacity: 1 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.48, delay: delayMs / 1000, ease: EASE_APPLE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * 9. DOHERTY THRESHOLD
 * Lightweight skeleton placeholder for async data or media.
 */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn("overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4", className)}
      aria-hidden="true"
    >
      <div className="skeleton aspect-[16/9] w-full" />
      <div className="mt-4 h-3 w-24 rounded-full skeleton" />
      <div className="mt-2 h-5 w-3/4 rounded-full skeleton" />
      <div className="mt-2 h-3 w-full rounded-full skeleton" />
    </div>
  );
}
