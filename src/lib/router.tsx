import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/utils/cn";

/**
 * Tiny hash router. Keeps every existing route path (/, /stalls, /stalls/:id, /map,
 * /offers, /register, /about) and adds the new ones, without needing server rewrites
 * (the production build is a single static index.html).
 */

const KNOWN = [
  "welcome", "stalls", "food", "games", "sports", "culturals", "creo", "events",
  "search", "map", "offers", "register", "about", "contact", "categories", "plan",
  "ai", "profile", "favorites", "more", "vendor", "admin",
];

// Bridge: a direct visit to a legacy path URL (e.g. /stalls?q=momos or /about#contact) → hash route.
(function bridgeLegacyUrl() {
  if (typeof window === "undefined") return;
  const { pathname, search, hash } = window.location;
  const first = pathname.split("/").filter(Boolean)[0];
  if (first && KNOWN.includes(first) && !hash.startsWith("#/")) {
    const path = first === "about" && hash === "#contact" ? "/contact" : pathname;
    window.history.replaceState(null, "", `/#${path}${search}`);
  }
})();

function read() {
  const h = window.location.hash.replace(/^#/, "") || "/";
  return h.startsWith("/") ? h : "/";
}
function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useLocation() {
  const full = useSyncExternalStore(subscribe, read, () => "/");
  const [pathRaw, qs = ""] = full.split("?");
  const path = pathRaw.replace(/\/+$/, "") || "/";
  return { path, query: new URLSearchParams(qs), full };
}

export function navigate(to: string, opts?: { replace?: boolean }) {
  if (opts?.replace) window.history.replaceState(null, "", `#${to}`);
  else window.location.hash = to;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** Update query string in place (used for shareable search/filter state). */
export function setQuery(params: Record<string, string | null | undefined>) {
  const { path, query } = (() => {
    const full = read();
    const [p, qs = ""] = full.split("?");
    return { path: p, query: new URLSearchParams(qs) };
  })();
  Object.entries(params).forEach(([k, v]) => (v ? query.set(k, v) : query.delete(k)));
  const s = query.toString();
  navigate(`${path}${s ? `?${s}` : ""}`, { replace: true });
}

export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  to: string;
  children?: ReactNode;
  activeClassName?: string;
  exact?: boolean;
}

export function Link({ to, className, activeClassName, exact, children, ...rest }: LinkProps) {
  const { path } = useLocation();
  const base = to.split("?")[0];
  const active = exact || base === "/" ? path === base : path === base || path.startsWith(base + "/");
  return (
    <a
      href={`#${to}`}
      aria-current={active ? "page" : undefined}
      className={cn(className, active && activeClassName)}
      {...rest}
    >
      {children}
    </a>
  );
}

/** Scroll to top on every route change (but keep position on query-only changes). */
export function ScrollToTop() {
  const { path } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [path]);
  return null;
}
