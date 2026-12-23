import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react";

export interface LocationState {
  path: string;
  search: string;
  query: URLSearchParams;
}

function readLocation(): LocationState {
  if (typeof window === "undefined") {
    return { path: "/", search: "", query: new URLSearchParams() };
  }
  const path = window.location.pathname || "/";
  const search = window.location.search || "";
  return { path, search, query: new URLSearchParams(search) };
}

const listeners = new Set<() => void>();
let current = readLocation();

function notify() {
  current = readLocation();
  listeners.forEach((fn) => fn());
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", notify);
}

export function navigate(to: string, opts?: { replace?: boolean }) {
  if (typeof window === "undefined") return;
  const url = new URL(to, window.location.origin);
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (opts?.replace) {
    window.history.replaceState(null, "", next);
  } else {
    window.history.pushState(null, "", next);
  }
  notify();
  if (!url.hash) {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
}

export function useLocation(): LocationState {
  const [loc, setLoc] = useState<LocationState>(current);
  useEffect(() => {
    const sync = () => setLoc(readLocation());
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return loc;
}

export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const pParts = pattern.split("/").filter(Boolean);
  const uParts = path.split("/").filter(Boolean);
  if (pParts.length !== uParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < pParts.length; i++) {
    if (pParts[i].startsWith(":")) {
      params[pParts[i].slice(1)] = decodeURIComponent(uParts[i]);
    } else if (pParts[i] !== uParts[i]) {
      return null;
    }
  }
  return params;
}

export function useNavigate() {
  return useCallback((to: string, opts?: { replace?: boolean }) => navigate(to, opts), []);
}

export function Link({
  to,
  children,
  className,
  onClick,
  ...rest
}: {
  to: string;
  children: ReactNode;
  className?: string;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
  "aria-label"?: string;
  "aria-current"?: "page" | undefined;
}) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
