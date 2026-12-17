import { useEffect, useRef, useState, type ReactNode } from "react";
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
 * Lightweight GPU-accelerated scroll reveal using IntersectionObserver.
 * Falls back immediately to visible when reduced motion is enabled.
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
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  });

  useEffect(() => {
    if (shown) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "40px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: shown ? `${delayMs}ms` : "0ms" }}
      className={cn(
        "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
        className,
      )}
    >
      {children}
    </div>
  );
}
