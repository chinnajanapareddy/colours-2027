import { createContext, useCallback, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

export type ThemeMode = "morning" | "night";

const STORAGE_KEY = "colours_theme_mode";

interface WaveState {
  id: number;
  x: number;
  y: number;
  to: ThemeMode;
  maxRadius: number;
}

interface ThemeContextValue {
  theme: ThemeMode;
  isTransitioning: boolean;
  toggleTheme: (e?: MouseEvent<HTMLElement> | { clientX: number; clientY: number }) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "morning";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "night" || saved === "morning") return saved;
  } catch {
    // ignore
  }
  return "morning";
}

function applyThemeToDocument(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode === "night" ? "dark" : "light";
}

function buildOrganicBlobPath(
  cx: number,
  cy: number,
  r: number,
  phase: number,
  lobesA = 5,
  lobesB = 3,
  wobble = 0.17,
): string {
  const count = 14;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const mod =
      1 +
      wobble * Math.sin(theta * lobesA + phase) +
      (wobble * 0.62) * Math.cos(theta * lobesB - phase * 1.35) +
      (wobble * 0.35) * Math.sin(theta * (lobesA + 2) + phase * 0.7);
    const rad = Math.max(0.5, r * mod);
    pts.push({
      x: cx + Math.cos(theta) * rad,
      y: cy + Math.sin(theta) * rad,
    });
  }

  const tension = 0.22;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < count; i++) {
    const p0 = pts[(i - 1 + count) % count];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % count];
    const p3 = pts[(i + 2) % count];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return `${d} Z`;
}

function easeOrganic(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const inOut = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const settle = Math.sin(t * Math.PI) * 0.025 * (1 - t);
  return Math.min(1.02, inOut + settle);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const initial = readInitialTheme();
    applyThemeToDocument(initial);
    return initial;
  });
  const [wave, setWave] = useState<WaveState | null>(null);
  const waveIdRef = useRef(0);
  const rafRef = useRef(0);
  const lockTimerRef = useRef(0);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  const toggleTheme = useCallback(
    (e?: MouseEvent<HTMLElement> | { clientX: number; clientY: number }) => {
      const nextTheme: ThemeMode = theme === "morning" ? "night" : "morning";

      let x = window.innerWidth - 64;
      let y = 36;
      if (e) {
        if ("currentTarget" in e && e.currentTarget && typeof e.currentTarget.getBoundingClientRect === "function") {
          const rect = e.currentTarget.getBoundingClientRect();
          x = rect.left + rect.width / 2;
          y = rect.top + rect.height / 2;
        } else if ("clientX" in e && typeof e.clientX === "number") {
          x = e.clientX;
          y = e.clientY;
        }
      }

      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        setTheme(nextTheme);
        return;
      }

      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(lockTimerRef.current);

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxDist = Math.max(
        Math.hypot(x, y),
        Math.hypot(vw - x, y),
        Math.hypot(x, vh - y),
        Math.hypot(vw - x, vh - y),
      );
      const maxRadius = maxDist * 1.38;
      const id = ++waveIdRef.current;

      setWave({ id, x, y, to: nextTheme, maxRadius });

      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      };

      if (typeof doc.startViewTransition === "function") {
        try {
          const vt = doc.startViewTransition(() => {
            applyThemeToDocument(nextTheme);
            setTheme(nextTheme);
          });
          void vt.finished.finally(() => {
            if (waveIdRef.current === id) setWave(null);
          });
          return;
        } catch {
          // fallback
        }
      }

      lockTimerRef.current = window.setTimeout(() => {
        if (waveIdRef.current === id) {
          applyThemeToDocument(nextTheme);
          setTheme(nextTheme);
        }
      }, 520);
    },
    [theme],
  );

  return (
    <ThemeContext.Provider value={{ theme, isTransitioning: Boolean(wave), toggleTheme }}>
      {children}
      <LiquidWaveLayer
        wave={wave}
        rafRef={rafRef}
        onFinish={(id) => {
          if (waveIdRef.current === id) setWave(null);
        }}
      />
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: "morning",
      isTransitioning: false,
      toggleTheme: () => {},
    };
  }
  return ctx;
}

function LiquidWaveLayer({
  wave,
  rafRef,
  onFinish,
}: {
  wave: WaveState | null;
  rafRef: React.MutableRefObject<number>;
  onFinish: (id: number) => void;
}) {
  const clipMainRef = useRef<SVGPathElement>(null);
  const waveBackRef = useRef<SVGPathElement>(null);
  const waveMidRef = useRef<SVGPathElement>(null);
  const waveGoldEdgeRef = useRef<SVGPathElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!wave) return;
    const duration = 1050;
    const start = performance.now();
    const { x, y, maxRadius, id } = wave;
    const supportsVT = typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === "function";

    const tick = (now: number) => {
      const rawT = Math.min(1, (now - start) / duration);
      const pMain = easeOrganic(rawT);
      const pMid = easeOrganic(Math.max(0, (rawT - 0.06) / 0.94));
      const pBack = easeOrganic(Math.max(0, (rawT - 0.12) / 0.88));

      const phase = rawT * Math.PI * 2.2;
      const rMain = 8 + maxRadius * pMain;
      const rMid = 4 + maxRadius * 0.96 * pMid;
      const rBack = 2 + maxRadius * 0.9 * pBack;

      const dMain = buildOrganicBlobPath(x, y, rMain, phase, 5, 3, 0.16);
      const dMid = buildOrganicBlobPath(x, y, rMid, phase + 1.1, 4, 3, 0.19);
      const dBack = buildOrganicBlobPath(x, y, rBack, phase + 2.3, 6, 4, 0.15);

      if (clipMainRef.current) clipMainRef.current.setAttribute("d", dMain);
      if (waveGoldEdgeRef.current) waveGoldEdgeRef.current.setAttribute("d", dMain);
      if (waveMidRef.current) waveMidRef.current.setAttribute("d", dMid);
      if (waveBackRef.current) waveBackRef.current.setAttribute("d", dBack);

      if (!supportsVT && overlayRef.current) {
        const fadeOut = rawT > 0.68 ? Math.max(0, 1 - (rawT - 0.68) / 0.32) : 1;
        overlayRef.current.style.opacity = String(fadeOut);
      }

      if (rawT < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        onFinish(id);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [wave, rafRef, onFinish]);

  const supportsVT = typeof document !== "undefined" && typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === "function";
  const isNightTarget = wave?.to === "night";

  return (
    <>
      <svg aria-hidden="true" className="pointer-events-none fixed left-0 top-0 h-0 w-0 overflow-hidden">
        <defs>
          <clipPath id="colours-liquid-wave-clip" clipPathUnits="userSpaceOnUse">
            <path ref={clipMainRef} d="M 0 0 Z" />
          </clipPath>
        </defs>
      </svg>

      {wave && (
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
        >
          <svg className="size-full" preserveAspectRatio="none">
            {!supportsVT && (
              <path
                ref={waveBackRef}
                d="M 0 0 Z"
                fill={isNightTarget ? "#211A18" : "#F3E8D6"}
                fillOpacity="0.92"
              />
            )}
            <path
              ref={waveMidRef}
              d="M 0 0 Z"
              fill={isNightTarget ? "#2B211E" : "#FFFFFF"}
              fillOpacity={supportsVT ? "0.2" : "0.96"}
              stroke={isNightTarget ? "#A82846" : "#E87A24"}
              strokeOpacity="0.34"
              strokeWidth="2.5"
            />
            <path
              ref={waveGoldEdgeRef}
              d="M 0 0 Z"
              fill={supportsVT ? "none" : isNightTarget ? "#141010" : "#FAF3E8"}
              stroke={isNightTarget ? "#E3BA66" : "#D4A548"}
              strokeOpacity="0.6"
              strokeWidth="3.5"
            />
          </svg>
        </div>
      )}
    </>
  );
}

export function ThemeToggleButton({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isNight = theme === "night";

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      aria-label={isNight ? "Switch to Morning Mode" : "Switch to Night Mode"}
      aria-pressed={isNight}
      title={isNight ? "Morning Mode" : "Night Mode"}
      className={`relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border transition-all duration-300 active:scale-90 ${
        isNight
          ? "border-[#E3BA66]/35 bg-[#2B211E] text-[#E3BA66] hover:bg-[#3A2C28]"
          : "border-[#7A162E]/15 bg-[#F3E8D6] text-[#7A162E] hover:bg-[#EAD8BF]"
      } ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-[18px] transition-transform duration-500"
        style={{ transform: isNight ? "rotate(-25deg)" : "rotate(0deg)" }}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <defs>
          <mask id="colours-mgr-sun-moon-mask">
            <rect x="0" y="0" width="24" height="24" fill="white" />
            <circle
              cx={isNight ? 16.2 : 25}
              cy={isNight ? 7.8 : 0}
              r={isNight ? 5.8 : 0}
              fill="black"
              className="transition-all duration-500"
            />
          </mask>
        </defs>
        <circle
          cx="12"
          cy="12"
          r={isNight ? 7.2 : 4.6}
          fill="currentColor"
          stroke="none"
          mask="url(#colours-mgr-sun-moon-mask)"
          className="transition-all duration-500"
        />
        <g
          style={{
            transformOrigin: "12px 12px",
            opacity: isNight ? 0 : 1,
            transform: isNight ? "scale(0.35) rotate(45deg)" : "scale(1) rotate(0deg)",
            transition: "all 400ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <line x1="12" y1="2" x2="12" y2="4.2" />
          <line x1="12" y1="19.8" x2="12" y2="22" />
          <line x1="4.93" y1="4.93" x2="6.5" y2="6.5" />
          <line x1="17.5" y1="17.5" x2="19.07" y2="19.07" />
          <line x1="2" y1="12" x2="4.2" y2="12" />
          <line x1="19.8" y1="12" x2="22" y2="12" />
          <line x1="4.93" y1="19.07" x2="6.5" y2="17.5" />
          <line x1="17.5" y1="6.5" x2="19.07" y2="4.93" />
        </g>
      </svg>
    </button>
  );
}
