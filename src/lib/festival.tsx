import Lenis from "lenis";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { registerSW } from "./sw";
import { EVENT } from "@/data/events";
import type { PlaceId } from "@/data/places";
import type { StrandId } from "@/data/strands";
import { clashesWith, mealToken, parsePlan, parseToken, tokenFor, type PlanItem } from "./planner";
import type { Day } from "./time";

const STORE = "colours27.plan";

interface Festival {
  /* Plan */
  tokens: string[];
  items: PlanItem[];
  hasEvent: (id: string) => boolean;
  toggleEvent: (id: string) => void;
  addMeal: (stallId: string, day: Day) => void;
  remove: (token: string) => void;
  replace: (tokens: string[], message?: string) => void;
  shared: string[] | null;
  dismissShared: () => void;

  /* Cross-section navigation */
  eventId: string | null;
  openEvent: (id: string | null) => void;
  strands: StrandId[];
  setStrands: (s: StrandId[]) => void;
  target: { from: PlaceId; to: PlaceId; at: number } | null;
  showOnMap: (to: PlaceId, from?: PlaceId) => void;
  goTo: (id: string) => void;

  toast: { text: string; undo?: () => void; at: number } | null;
  say: (text: string, undo?: () => void) => void;

  /* Web-app: hash routes, command palette, install prompt */
  view: string;
  goView: (view: string) => void;
  palette: boolean;
  setPalette: (open: boolean) => void;
  install: () => void;
  canInstall: boolean;
  standalone: boolean;
}

export const VIEWS = ["home", "events", "food", "map", "plan", "ask", "stories", "games"] as const;
export type View = (typeof VIEWS)[number];

const routeOf = (): View => {
  const v = window.location.hash.replace(/^#\/?/, "").split("?")[0].split("&")[0].replace("plan=", "plan");
  return (VIEWS as readonly string[]).includes(v) ? (v as View) : "home";
};

const Ctx = createContext<Festival | null>(null);

export function useFestival() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFestival needs FestivalProvider");
  return v;
}

function readShared(): string[] | null {
  const m = /plan=([^&]+)/.exec(window.location.hash);
  if (!m) return null;
  const tokens = decodeURIComponent(m[1]).split(",").filter((t) => parseToken(t));
  return tokens.length ? tokens : null;
}

function readStored(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(raw) ? raw.filter((t): t is string => typeof t === "string" && !!parseToken(t)) : [];
  } catch {
    return [];
  }
}

export function FestivalProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokens] = useState<string[]>(readStored);
  const [shared, setShared] = useState<string[] | null>(readShared);
  const [eventId, setEventId] = useState<string | null>(null);
  const [strands, setStrands] = useState<StrandId[]>([]);
  const [target, setTarget] = useState<Festival["target"]>(null);
  const [toast, setToast] = useState<Festival["toast"]>(null);
  const [view, setView] = useState<View>(routeOf);
  const [palette, setPalette] = useState(false);
  const installEvt = useRef<{ prompt: () => Promise<unknown>; preventDefault: () => void } | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [standalone] = useState(() => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => {
    registerSW();
    const onHash = () => setView(routeOf());
    const onInstall = (e: Event) => {
      e.preventDefault();
      installEvt.current = e as never;
      setCanInstall(true);
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("beforeinstallprompt", onInstall);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("beforeinstallprompt", onInstall);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => parsePlan(tokens), [tokens]);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(tokens));
    } catch {
      /* Private browsing: the plan simply lasts for this visit. */
    }
  }, [tokens]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const l = new Lenis({ autoRaf: true, lerp: 0.11, anchors: true });
    lenis.current = l;
    return () => {
      l.destroy();
      lenis.current = null;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const goView = useCallback((v: string) => {
    const current = window.location.hash.replace(/^#\/?/, "") || "/";
    const next = v === "home" ? "/" : `/${v}`;
    if (current !== next) window.location.hash = next;
    else window.scrollTo({ top: 0 });
  }, []);

  const install = useCallback(() => {
    void installEvt.current?.prompt();
  }, []);

  const goTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenis.current) lenis.current.scrollTo(el, { force: true });
    else el.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    if (shared) setTimeout(() => goTo("plan"), 400);
    // Only on first load, when arriving from a shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Freeze the page behind an open sheet. */
  useEffect(() => {
    if (eventId) lenis.current?.stop();
    else lenis.current?.start();
  }, [eventId]);

  const say = useCallback((text: string, undo?: () => void) => setToast({ text, undo, at: Date.now() }), []);

  const add = useCallback(
    (token: string) => {
      const item = parseToken(token);
      if (!item) return;
      const before = tokens;
      const clash = clashesWith(item, items)[0];
      setTokens([...tokens, token]);
      say(clash ? `${item.title} added. It overlaps ${clash.title}.` : `${item.title} is in your plan.`, () => setTokens(before));
    },
    [items, say, tokens],
  );

  const remove = useCallback(
    (token: string) => {
      const before = tokens;
      setTokens(tokens.filter((t) => t !== token));
      say(`${parseToken(token)?.title ?? "Stop"} removed.`, () => setTokens(before));
    },
    [say, tokens],
  );

  const value: Festival = {
    tokens,
    items,
    hasEvent: (id) => items.some((i) => i.eventId === id),
    toggleEvent: (id) => {
      const existing = items.find((i) => i.eventId === id);
      if (existing) remove(existing.token);
      else add(tokenFor(EVENT[id], items));
    },
    addMeal: (stallId, day) => add(mealToken(stallId, day, items)),
    remove,
    replace: (next, message) => {
      const before = tokens;
      setTokens(next);
      if (message) say(message, () => setTokens(before));
    },
    shared,
    dismissShared: () => {
      setShared(null);
      history.replaceState(null, "", window.location.pathname + window.location.search);
    },
    eventId,
    openEvent: setEventId,
    strands,
    setStrands,
    target,
    showOnMap: (to, from = "gate") => {
      setEventId(null);
      setTarget({ from: from === to ? "help" : from, to, at: Date.now() });
      setTimeout(() => goTo("map"), 60);
    },
    goTo,
    toast,
    say,
    view,
    goView,
    palette,
    setPalette,
    install,
    canInstall,
    standalone,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
