import { ArrowRightIcon, ArrowSquareOutIcon, CheckCircleIcon, CircleIcon } from "@phosphor-icons/react";
import { DietMark, PageTitle, Switch } from "../components/ui";
import type { Route } from "../components/Shell";
import { api, type MenuItem } from "../lib/api";
import { isStockPhoto, PUBLIC_SITE, rupees, today } from "../lib/festival";
import { useStore } from "../lib/store";

export function Home({ go }: { go: (route: Route) => void }) {
  const { profile, stall, menu, offers, putItem, run } = useStore();
  if (!stall) return null;

  const isGame = stall.main_category === "games";
  const available = menu.filter((m) => m.available).length;
  const live = offers.filter((o) => o.approval_status === "approved" && o.valid_from <= today() && o.valid_to >= today()).length;
  const pending = offers.filter((o) => o.approval_status === "pending").length;

  const tasks: Array<[string, boolean, Route]> = [
    ["Upload your own cover photo", !isStockPhoto(stall.image), "stall"],
    ["Write a short tagline", Boolean(stall.tagline.trim()), "stall"],
    ["Describe your stall", stall.description.trim().length >= 40, "stall"],
    ...(isGame
      ? ([
          ["Set the game name and price", Boolean(stall.game_name) && stall.game_price != null, "stall"],
          ["Explain the game rules", Boolean(stall.game_rules), "stall"],
        ] as Array<[string, boolean, Route]>)
      : ([
          ["Add at least 3 menu items", menu.length >= 3, "menu"],
          ["Add a photo to every item", menu.length > 0 && menu.every((m) => m.image), "menu"],
        ] as Array<[string, boolean, Route]>)),
  ];
  const percent = Math.round((tasks.filter(([, ok]) => ok).length / tasks.length) * 100);

  const toggle = (item: MenuItem) =>
    run(
      async () => putItem(await api.updateItem(item.id, { available: !item.available })),
      `${item.name} is ${item.available ? "sold out" : "available"}.`,
    );

  const stats: Array<[string, string | number, string, Route]> = [
    ...(isGame
      ? ([
          ["Price per play", stall.game_price != null ? rupees(stall.game_price) : "Not set", stall.game_name || "Add your game", "stall"],
          ["Play time", stall.game_duration || "Not set", "per turn", "stall"],
        ] as Array<[string, string, string, Route]>)
      : ([
          ["On sale now", available, `of ${menu.length} items`, "menu"],
          ["Sold out", menu.length - available, "items", "menu"],
        ] as Array<[string, number, string, Route]>)),
    ["Live offers", live, "running today", "offers"],
    ["Waiting", pending, "for admin approval", "offers"],
  ];

  return (
    <div className="space-y-6">
      <PageTitle
        title={`Hello, ${(profile.full_name || profile.email).split(" ")[0]}`}
        sub={`Here is how ${stall.name} looks today.`}
        actions={
          (PUBLIC_SITE || !import.meta.env.DEV) && (
            <a href={`${PUBLIC_SITE}/stalls/${encodeURIComponent(stall.id)}`} target="_blank" rel="noreferrer" className="btn btn-secondary">
              <ArrowSquareOutIcon size={18} weight="bold" /> See public page
            </a>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(([label, value, detail, route]) => (
          <button key={label} type="button" onClick={() => go(route)} className="card lift min-w-0 p-4 text-left sm:p-5">
            <p className="text-sm font-semibold text-muted">{label}</p>
            <p className="mt-2 truncate text-3xl font-bold sm:text-4xl">{value}</p>
            <p className="mt-1 truncate text-sm text-muted">{detail}</p>
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold">Stall checklist</h2>
            <span className="text-sm font-semibold text-muted">{percent}% ready</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label="Stall readiness" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-good transition-[width] duration-700" style={{ width: `${percent}%` }} />
          </div>
          <ul className="mt-3 divide-y divide-line">
            {tasks.map(([label, ok, route]) => (
              <li key={label}>
                <button type="button" onClick={() => go(route)} className="flex min-h-12 w-full items-center gap-3 py-2 text-left">
                  {ok ? <CheckCircleIcon size={22} weight="fill" className="shrink-0 text-good" /> : <CircleIcon size={22} className="shrink-0 text-muted" />}
                  <span className={ok ? "text-muted line-through" : "font-semibold"}>{label}</span>
                  {!ok && <ArrowRightIcon size={16} weight="bold" className="ml-auto shrink-0 text-muted" />}
                </button>
              </li>
            ))}
          </ul>
        </section>

        {!isGame && (
          <section className="card p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-bold">Quick availability</h2>
              <button type="button" onClick={() => go("menu")} className="text-sm font-semibold underline underline-offset-4">Full menu</button>
            </div>
            <p className="mt-1 text-sm text-muted">Switch off a dish the moment it runs out.</p>
            {menu.length === 0 ? (
              <button type="button" onClick={() => go("menu")} className="btn btn-primary mt-4">Add your first item</button>
            ) : (
              <ul className="mt-2 max-h-96 divide-y divide-line overflow-y-auto">
                {menu.map((item) => (
                  <li key={item.id} className="flex min-h-14 items-center gap-3 py-2">
                    <DietMark diet={item.diet} />
                    <span className={`min-w-0 flex-1 truncate font-semibold ${item.available ? "" : "text-muted line-through"}`}>{item.name}</span>
                    <span className="text-sm text-muted">{rupees(item.price)}</span>
                    <Switch checked={item.available} onChange={() => void toggle(item)} label={`${item.name} available`} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
