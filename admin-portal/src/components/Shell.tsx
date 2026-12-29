import { ArrowsClockwiseIcon, CameraIcon, ClipboardTextIcon, ForkKnifeIcon, HouseIcon, SignOutIcon, StorefrontIcon, TagIcon, TrophyIcon, UserCircleIcon, UsersIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { AdminProfile } from "../lib/session";
import { useStore } from "../lib/store";
import { ThemeToggleButton } from "../lib/theme";
import { Dashboard } from "../pages/Dashboard";
import { DailyDiaries } from "../pages/DailyDiaries";
import { FoodStoryContest } from "../pages/FoodStoryContest";
import { Managers } from "../pages/Managers";
import { Menu } from "../pages/Menu";
import { Offers } from "../pages/Offers";
import { StallOnboarding } from "../pages/StallOnboarding";
import { Stalls } from "../pages/Stalls";
import { Visitors } from "../pages/Visitors";
import { Button, Overlays, cx } from "./ui";

const NAV = [
  ["dashboard", "Dashboard", HouseIcon],
  ["onboarding", "Stall Onboarding", ClipboardTextIcon],
  ["contest", "Story Contest", TrophyIcon],
  ["diaries", "Daily Diaries", CameraIcon],
  ["visitors", "Logins", UserCircleIcon],
  ["managers", "Managers", UsersIcon],
  ["stalls", "Stalls", StorefrontIcon],
  ["offers", "Offers", TagIcon],
  ["menu", "Menus", ForkKnifeIcon],
] as const;

export type Route = (typeof NAV)[number][0];

/** "#/stalls/unassigned" → route "stalls", argument "unassigned". */
function fromHash(): { route: Route; arg: string } {
  const [, name, arg = ""] = window.location.hash.split("/");
  return { route: NAV.find(([id]) => id === name)?.[0] ?? "dashboard", arg: decodeURIComponent(arg) };
}

export function Shell({ profile, signOut }: { profile: AdminProfile; signOut: () => Promise<void> }) {
  const { offers, loading, loaded, loadError, reload } = useStore();
  const [{ route, arg }, setLocation] = useState(fromHash);

  useEffect(() => {
    const onHash = () => {
      setLocation(fromHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const pending = offers.filter((o) => o.approval_status === "pending").length;
  const links = NAV.map(([id, label, Icon]) => (
    <a key={id} href={`#/${id}`} aria-current={route === id ? "page" : undefined} className="nav-item">
      <Icon size={26} weight={route === id ? "fill" : "regular"} />
      <span>{label}</span>
      {id === "offers" && pending > 0 && <span className="badge" title={`${pending} waiting for approval`}>{pending}</span>}
    </a>
  ));

  const brand = (
    <p className="leading-tight">
      <span className="block text-xl font-bold tracking-tight">COLOURS <span className="text-brand">2027</span></span>
      <span className="text-sm text-muted">Admin Panel</span>
    </p>
  );

  const tools = (
    <div className="flex items-center gap-2">
      <button type="button" className="icon-btn" onClick={() => void reload()} disabled={loading} aria-label="Refresh data" title="Refresh data">
        <ArrowsClockwiseIcon size={22} className={cx(loading && "animate-spin")} />
      </button>
      <ThemeToggleButton />
      <button type="button" className="icon-btn" onClick={() => void signOut()} aria-label="Sign out" title="Sign out">
        <SignOutIcon size={22} />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="sidebar">
        {brand}
        <nav aria-label="Main" className="mt-6 grid gap-1.5">{links}</nav>
        <div className="mt-auto pt-4">
          <p className="mb-2 truncate text-sm font-semibold" title={profile.email}>{profile.full_name || profile.email}</p>
          {tools}
        </div>
      </aside>

      <header className="topbar"><div className="flex items-center justify-between gap-3">{brand}{tools}</div></header>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 sm:px-8 lg:pb-16 lg:pt-10">
        {loadError && (
          <div role="alert" className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="font-semibold text-bad">{loadError}</p>
            <Button onClick={() => void reload()}>Try again</Button>
          </div>
        )}
        {!loaded ? (
          !loadError && (
            <div role="status" aria-label="Loading" className="space-y-4">
              <div className="skeleton h-12 w-2/3" />
              <div className="skeleton h-32" />
              <div className="skeleton h-72" />
            </div>
          )
        ) : (
          <div key={route} className="page">
            {route === "dashboard" && <Dashboard />}
            {route === "onboarding" && <StallOnboarding />}
            {route === "contest" && <FoodStoryContest />}
            {route === "diaries" && <DailyDiaries />}
            {route === "visitors" && <Visitors />}
            {route === "managers" && <Managers key={arg} openId={arg} />}
            {route === "stalls" && <Stalls key={arg} initial={arg} />}
            {route === "offers" && <Offers />}
            {route === "menu" && <Menu />}
          </div>
        )}
      </main>

      <nav aria-label="Main" className="bottombar">{links}</nav>
      <Overlays />
    </div>
  );
}
