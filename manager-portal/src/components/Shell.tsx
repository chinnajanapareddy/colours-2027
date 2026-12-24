import { ArrowsClockwiseIcon, ClipboardTextIcon, ForkKnifeIcon, HouseIcon, StorefrontIcon, TagIcon, UserCircleIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { ThemeToggleButton } from "../lib/theme";
import { Account } from "../pages/Account";
import { Home } from "../pages/Home";
import { Menu } from "../pages/Menu";
import { Offers } from "../pages/Offers";
import { StallPage } from "../pages/StallPage";
import { StallRequests } from "../pages/StallRequests";
import { Button, Empty, Overlays, cx } from "./ui";

export type Route = "home" | "stall" | "menu" | "offers" | "requests" | "account";

const NAV = [
  ["home", "Home", HouseIcon],
  ["stall", "My stall", StorefrontIcon],
  ["menu", "Menu", ForkKnifeIcon],
  ["offers", "Offers", TagIcon],
  ["requests", "Stall Requests", ClipboardTextIcon],
  ["account", "Account", UserCircleIcon],
] as const;

const routeFromHash = (): Route => NAV.find(([id]) => `#/${id}` === window.location.hash)?.[0] ?? "home";

export function Shell() {
  const { stalls, stall, selectStall, menu, offers, loading, loadError, reload, leaveGuard } = useStore();
  const [route, setRoute] = useState<Route>(routeFromHash);
  const current = useRef(route);
  current.current = route;

  // The hash keeps back/forward and refresh working. Unsaved edits are checked first.
  useEffect(() => {
    const onHash = async () => {
      const next = routeFromHash();
      if (next === current.current) return;
      const target = window.location.hash;
      history.replaceState(null, "", `#/${current.current}`);
      if (!(await leaveGuard())) return;
      history.replaceState(null, "", target);
      setRoute(next);
      window.scrollTo({ top: 0 });
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (document.querySelector(".savebar, [role=dialog]")) e.preventDefault();
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [leaveGuard]);

  const go = useCallback((next: Route) => {
    window.location.hash = `/${next}`;
  }, []);

  const switchStall = async (id: string) => {
    if (await leaveGuard()) selectStall(id);
  };

  // A game stall has no menu unless items already exist.
  const nav = NAV.filter(([id]) => id !== "menu" || stall?.main_category !== "games" || menu.length > 0);
  const badges: Partial<Record<Route, [number, string]>> = {
    menu: [menu.filter((m) => !m.available).length, "sold out"],
    offers: [offers.filter((o) => o.approval_status === "pending").length, "waiting for approval"],
  };

  const links = nav.map(([id, label, Icon]) => {
    const [count, meaning] = badges[id] ?? [0, ""];
    return (
      <a key={id} href={`#/${id}`} aria-current={route === id ? "page" : undefined} className="nav-item">
        <Icon size={26} weight={route === id ? "fill" : "regular"} />
        <span>{label}</span>
        {count > 0 && <span className="badge" title={`${count} ${meaning}`}>{count}</span>}
      </a>
    );
  });

  const switcher = stalls.length > 0 && (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold text-muted">Managing stall</span>
      <select value={stall?.id} onChange={(e) => void switchStall(e.target.value)} disabled={stalls.length === 1} className="input stall-select">
        {stalls.map((s) => (
          <option key={s.id} value={s.id}>{s.stall_number ? `#${s.stall_number} · ` : ""}{s.name}</option>
        ))}
      </select>
    </label>
  );

  const brand = (
    <p className="leading-tight">
      <span className="block text-xl font-bold tracking-tight">COLOURS <span className="text-brand">2027</span></span>
      <span className="text-sm text-muted">Stall Portal</span>
    </p>
  );

  const tools = (
    <div className="flex items-center gap-2">
      <button type="button" className="icon-btn" onClick={() => void reload()} disabled={loading} aria-label="Refresh data" title="Refresh data">
        <ArrowsClockwiseIcon size={22} className={cx(loading && "animate-spin")} />
      </button>
      <ThemeToggleButton />
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="sidebar">
        {brand}
        <div className="mt-6">{switcher}</div>
        <nav aria-label="Main" className="mt-5 grid gap-1.5">{links}</nav>
        <div className="mt-auto pt-4">{tools}</div>
      </aside>

      <header className="topbar">
        <div className="flex items-center justify-between gap-3">{brand}{tools}</div>
        {switcher && <div className="mt-3">{switcher}</div>}
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 sm:px-8 lg:pb-16 lg:pt-10">
        {loadError && (
          <div role="alert" className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="font-semibold text-bad">{loadError}</p>
            <Button onClick={() => void reload()}>Try again</Button>
          </div>
        )}
        {route === "account" ? (
          <div className="page"><Account /></div>
        ) : route === "requests" ? (
          <div className="page"><StallRequests /></div>
        ) : !stall ? (
          loading ? (
            <div aria-label="Loading your stalls" role="status" className="space-y-4">
              <div className="skeleton h-12 w-2/3" />
              <div className="skeleton h-32" />
              <div className="skeleton h-72" />
            </div>
          ) : (
            !loadError && <Empty title="No stalls assigned yet" body="Ask the festival admin to assign your stall to this account, then refresh." action={<Button onClick={() => void reload()}>Refresh</Button>} />
          )
        ) : (
          <div key={`${route}-${stall.id}`} className="page">
            {route === "home" && <Home go={go} />}
            {route === "stall" && <StallPage stall={stall} />}
            {route === "menu" && <Menu />}
            {route === "offers" && <Offers />}
          </div>
        )}
      </main>

      <nav aria-label="Main" className="bottombar">{links}</nav>
      <Overlays />
    </div>
  );
}
