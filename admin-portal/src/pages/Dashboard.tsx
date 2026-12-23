import { PageTitle } from "../components/ui";
import { managersOf, stallLabel, when } from "../lib/derive";
import { useStore } from "../lib/store";

export function Dashboard() {
  const { stalls, managers, offers, menu, slotCount } = useStore();

  const assigned = stalls.filter((s) => managersOf(s, managers).length > 0).length;
  const suspendedStalls = new Set(stalls.filter((s) => s.status === "suspended").map((s) => s.id));
  const published = menu.filter((m) => !suspendedStalls.has(m.stall_id));
  const pending = offers.filter((o) => o.approval_status === "pending").length;
  const active = managers.filter((m) => m.status === "active").length;

  const cards: Array<[string, number, string, string]> = [
    ["Total stalls", stalls.length, `records, of ${slotCount} ground slots`, "#/stalls"],
    ["Total managers", managers.length, `${active} active · ${managers.length - active} suspended`, "#/managers"],
    ["Assigned stalls", assigned, "have a manager", "#/stalls/assigned"],
    ["Unassigned stalls", stalls.length - assigned, "need a manager", "#/stalls/unassigned"],
    ["Pending offers", pending, "waiting for your approval", "#/offers"],
    ["Published menu items", published.length, `${published.filter((m) => m.available).length} available now`, "#/menu"],
  ];

  // There is no audit log, so this is read from the records' own timestamps.
  const stallName = (id: string) => stallLabel(stalls.find((s) => s.id === id));
  const activity = [
    ...managers.map((m) => ({ at: m.created_at, text: `Manager account created: ${m.full_name}` })),
    ...offers.map((o) => ({ at: o.created_at, text: `Offer added: ${o.title} (${stallName(o.stall_id)})` })),
    ...offers.filter((o) => o.updated_at !== o.created_at).map((o) => ({ at: o.updated_at, text: `Offer updated, now ${o.approval_status}: ${o.title}` })),
    ...stalls.map((s) => ({ at: s.updated_at, text: `Stall record changed: ${stallLabel(s)}` })),
    ...menu.map((m) => ({ at: m.updated_at, text: `Menu item changed: ${m.name} (${stallName(m.stall_id)})` })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 10);

  return (
    <div className="space-y-6">
      <PageTitle title="Dashboard" sub="The festival at a glance." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.map(([label, value, note, href]) => (
          <a key={label} href={href} className="card lift p-5">
            <p className="text-sm font-semibold text-muted">{label}</p>
            <p className="my-1 text-4xl font-bold">{value}</p>
            <p className="text-sm text-muted">{note}</p>
          </a>
        ))}
      </div>
      <section className="card">
        <header className="px-5 pt-5">
          <h2 className="text-xl font-bold">Recently changed</h2>
          <p className="text-sm text-muted">Latest record timestamps. It does not show who made a change, and deletions don't appear.</p>
        </header>
        <ul className="rows mt-2">
          {activity.map((a, i) => (
            <li key={i} className="row justify-between">
              <span className="min-w-0">{a.text}</span>
              <time className="text-sm text-muted" dateTime={a.at}>{when(a.at)}</time>
            </li>
          ))}
          {!activity.length && <li className="row text-muted">Nothing yet.</li>}
        </ul>
      </section>
    </div>
  );
}
