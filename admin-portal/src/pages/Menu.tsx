import { useState } from "react";
import { Button, Chips, DietMark, Drawer, Empty, PageTitle, Switch } from "../components/ui";
import { api, type MenuItem } from "../lib/api";
import { money, stallLabel, when } from "../lib/derive";
import { useStore } from "../lib/store";

type Filter = "all" | "available" | "soldout" | "nophoto" | "nodescription";
const PAGE = 50;

export function Menu() {
  const { menu, stalls, run } = useStore();
  const [search, setSearch] = useState("");
  const [stallId, setStallId] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState("");
  const [saving, setSaving] = useState("");

  const stallName = (id: string) => stallLabel(stalls.find((s) => s.id === id));
  const shown = menu
    .filter((m) => !stallId || m.stall_id === stallId)
    .filter((m) => ({ all: true, available: m.available, soldout: !m.available, nophoto: !m.image, nodescription: !m.description })[filter])
    .filter((m) => `${m.name} ${m.section} ${stallName(m.stall_id)}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => stallName(a.stall_id).localeCompare(stallName(b.stall_id)) || a.section.localeCompare(b.section));
  const selected = menu.find((m) => m.id === open);

  const toggle = async (item: MenuItem, available: boolean) => {
    setSaving(item.id);
    await run(() => api.setAvailability(item.id, available), `${item.name} is ${available ? "available" : "sold out"}.`);
    setSaving("");
  };

  return (
    <div className="space-y-5">
      <PageTitle title="Menus" sub={`${menu.length} items · ${menu.filter((m) => !m.available).length} sold out`} />
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <input className="input" type="search" placeholder="Search dish, section or stall" aria-label="Search menu items" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input" aria-label="Filter by stall" value={stallId} onChange={(e) => setStallId(e.target.value)}>
          <option value="">All stalls</option>
          {stalls.map((s) => <option key={s.id} value={s.id}>{stallLabel(s)}</option>)}
        </select>
      </div>
      <Chips value={filter} onChange={setFilter} options={[["all", "All"], ["available", "Available"], ["soldout", "Sold out"], ["nophoto", "No photo"], ["nodescription", "No description"]]} />
      {shown.length ? (
        <ul className="card rows">
          {shown.slice(0, limit).map((m) => (
            <li key={m.id} className="row">
              <DietMark diet={m.diet} />
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-bold">{m.name} <span className="font-semibold text-muted">· {money(m.price)}</span></p>
                <p className="text-sm text-muted">{stallName(m.stall_id)} · {m.section}</p>
              </div>
              <span className="text-sm font-semibold text-muted">{m.available ? "Available" : "Sold out"}</span>
              <Switch label={`${m.name} available`} checked={m.available} disabled={saving === m.id} onChange={(v) => void toggle(m, v)} />
              <Button variant="ghost" onClick={() => setOpen(m.id)} aria-label={`Review ${m.name}`}>Review</Button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No menu items found" body="Try a different search or filter." />
      )}
      {shown.length > limit && <Button onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit} left)</Button>}
      {selected && (
        <Drawer title={selected.name} onClose={() => setOpen("")} footer={<Button onClick={() => setOpen("")}>Close</Button>}>
          <div className="space-y-4">
            {selected.image ? <img src={selected.image} alt="" className="aspect-video w-full rounded-2xl object-cover" /> : <p className="rounded-2xl bg-soft p-6 text-center text-muted">No photo</p>}
            <p>{selected.description || <span className="text-muted">No description.</span>}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">Stall</dt><dd>{stallName(selected.stall_id)}</dd>
              <dt className="text-muted">Section</dt><dd>{selected.section}</dd>
              <dt className="text-muted">Price</dt><dd>{money(selected.price)}</dd>
              <dt className="text-muted">Diet</dt><dd className="flex items-center gap-2"><DietMark diet={selected.diet} />{selected.diet === "nonveg" ? "Non-veg" : selected.diet === "egg" ? "Egg" : "Veg"}</dd>
              <dt className="text-muted">Availability</dt><dd>{selected.available ? "Available" : "Sold out"}</dd>
              <dt className="text-muted">Highlights</dt><dd>{[selected.popular && "Popular", selected.featured && "Featured"].filter(Boolean).join(", ") || "None"}</dd>
              <dt className="text-muted">Last change</dt><dd>{when(selected.updated_at)}</dd>
            </dl>
          </div>
        </Drawer>
      )}
    </div>
  );
}
