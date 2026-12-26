import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { Button, Chips, DietMark, Drawer, Empty, Field, PageTitle, PhotoPicker, Switch } from "../components/ui";
import { api, type Diet, type MenuItem } from "../lib/api";
import { money, stallLabel, when } from "../lib/derive";
import { useStore } from "../lib/store";

type Filter = "all" | "available" | "soldout" | "nophoto" | "nodescription";
const PAGE = 50;

interface BulkRow {
  name: string;
  price: string;
  diet: Diet;
  section: string;
}

const emptyBulkRow = (): BulkRow => ({ name: "", price: "", diet: "veg", section: "Mains" });

export function AddMenuDrawer({
  initialStallId = "",
  onClose,
}: {
  initialStallId?: string;
  onClose: () => void;
}) {
  const { stalls, run } = useStore();
  const [mode, setMode] = useState<"single" | "bulk">("bulk");
  const [stallId, setStallId] = useState(initialStallId || stalls[0]?.id || "");
  const [busy, setBusy] = useState(false);

  // Single item state
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [section, setSection] = useState("Mains");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [available, setAvailable] = useState(true);
  const [popular, setPopular] = useState(false);
  const [featured, setFeatured] = useState(false);

  // Bulk list state
  const [rows, setRows] = useState<BulkRow[]>([emptyBulkRow(), emptyBulkRow(), emptyBulkRow()]);

  const updateRow = <K extends keyof BulkRow>(idx: number, key: K, val: BulkRow[K]) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));

  const submitSingle = async (e: FormEvent) => {
    e.preventDefault();
    if (!stallId) return;
    setBusy(true);
    const ok = await run(
      () =>
        api.createMenuItem(stallId, {
          name: name.trim(),
          price: Number(price) || 0,
          diet,
          section: section.trim() || "Mains",
          description: description.trim(),
          image: image || null,
          available,
          popular,
          featured,
        }),
      `${name.trim()} added to menu.`,
    );
    setBusy(false);
    if (ok) onClose();
  };

  const validBulkRows = rows.filter((r) => r.name.trim() && r.price !== "" && Number(r.price) >= 0);

  const submitBulk = async (e: FormEvent) => {
    e.preventDefault();
    if (!stallId || !validBulkRows.length) return;
    setBusy(true);
    const ok = await run(async () => {
      for (const r of validBulkRows) {
        await api.createMenuItem(stallId, {
          name: r.name.trim(),
          price: Number(r.price) || 0,
          diet: r.diet,
          section: r.section.trim() || "Mains",
          available: true,
        });
      }
    }, `Added ${validBulkRows.length} menu item${validBulkRows.length === 1 ? "" : "s"} to stall.`);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Drawer
      title="Add menu items to stall"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          {mode === "single" ? (
            <Button variant="primary" type="submit" form="add-menu-single" busy={busy} disabled={!stallId || !name.trim() || price === ""}>
              Add item
            </Button>
          ) : (
            <Button variant="primary" type="submit" form="add-menu-bulk" busy={busy} disabled={!stallId || validBulkRows.length === 0}>
              Save {validBulkRows.length} item{validBulkRows.length === 1 ? "" : "s"}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Target stall">
          <select className="input" value={stallId} onChange={(e) => setStallId(e.target.value)} required>
            <option value="">Select a stall…</option>
            {stalls.map((s) => (
              <option key={s.id} value={s.id}>
                {stallLabel(s)} {s.vendor ? `· ${s.vendor}` : ""}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex gap-2 border-b border-line pb-3">
          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${mode === "bulk" ? "bg-ink text-white" : "bg-soft text-muted"}`}
          >
            Menu list (multiple)
          </button>
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${mode === "single" ? "bg-ink text-white" : "bg-soft text-muted"}`}
          >
            Single item (with photo)
          </button>
        </div>

        {mode === "bulk" ? (
          <form id="add-menu-bulk" onSubmit={submitBulk} className="space-y-3">
            <p className="text-xs text-muted">Add multiple dishes to this stall at once. Empty rows are skipped.</p>
            <div className="space-y-2.5">
              {rows.map((r, idx) => (
                <div key={idx} className="grid grid-cols-[1.5fr_0.8fr_0.9fr_1fr_auto] items-center gap-2 rounded-xl border border-line bg-soft/50 p-2">
                  <input
                    className="input h-9 text-xs"
                    placeholder="Dish name"
                    value={r.name}
                    onChange={(e) => updateRow(idx, "name", e.target.value)}
                  />
                  <input
                    className="input h-9 text-xs"
                    type="number"
                    min={0}
                    step="any"
                    placeholder="₹ Price"
                    value={r.price}
                    onChange={(e) => updateRow(idx, "price", e.target.value)}
                  />
                  <select
                    className="input h-9 text-xs"
                    value={r.diet}
                    onChange={(e) => updateRow(idx, "diet", e.target.value as Diet)}
                  >
                    <option value="veg">Veg</option>
                    <option value="nonveg">Non-veg</option>
                    <option value="egg">Egg</option>
                  </select>
                  <input
                    className="input h-9 text-xs"
                    placeholder="Section"
                    value={r.section}
                    onChange={(e) => updateRow(idx, "section", e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label="Remove row"
                    onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyBulkRow()]))}
                    className="grid size-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              ))}
            </div>
            <Button type="button" onClick={() => setRows((prev) => [...prev, emptyBulkRow()])}>
              <PlusIcon size={15} weight="bold" /> Add another dish row
            </Button>
          </form>
        ) : (
          <form id="add-menu-single" onSubmit={submitSingle} className="space-y-4">
            <PhotoPicker label="dish photo" value={image} onUploaded={setImage} className="aspect-video" />
            <Field label="Dish name">
              <input className="input" required maxLength={140} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chicken Dum Biryani" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price (₹)">
                <input className="input" type="number" required min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="150" />
              </Field>
              <Field label="Diet">
                <select className="input" value={diet} onChange={(e) => setDiet(e.target.value as Diet)}>
                  <option value="veg">Veg</option>
                  <option value="nonveg">Non-veg</option>
                  <option value="egg">Egg</option>
                </select>
              </Field>
            </div>
            <Field label="Section">
              <input className="input" maxLength={60} value={section} onChange={(e) => setSection(e.target.value)} placeholder="Mains, Starters, Beverages…" />
            </Field>
            <Field label="Description">
              <textarea className="input" rows={3} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <div className="space-y-2">
              <div className="flex items-center justify-between"><span className="font-semibold">Available now</span><Switch label="Available" checked={available} onChange={setAvailable} /></div>
              <div className="flex items-center justify-between"><span className="font-semibold">Popular</span><Switch label="Popular" checked={popular} onChange={setPopular} /></div>
              <div className="flex items-center justify-between"><span className="font-semibold">Featured</span><Switch label="Featured" checked={featured} onChange={setFeatured} /></div>
            </div>
          </form>
        )}
      </div>
    </Drawer>
  );
}

function EditMenuDrawer({
  item,
  stallName,
  onClose,
}: {
  item: MenuItem;
  stallName: string;
  onClose: () => void;
}) {
  const { run, confirm } = useStore();
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(String(item.price));
  const [diet, setDiet] = useState<Diet>(item.diet);
  const [section, setSection] = useState(item.section);
  const [description, setDescription] = useState(item.description);
  const [image, setImage] = useState(item.image ?? "");
  const [available, setAvailable] = useState(item.available);
  const [popular, setPopular] = useState(item.popular);
  const [featured, setFeatured] = useState(item.featured);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await run(
      () =>
        api.updateMenuItem(item.id, {
          name: name.trim(),
          price: Number(price) || 0,
          diet,
          section: section.trim() || "Mains",
          description: description.trim(),
          image: image || null,
          available,
          popular,
          featured,
        }),
      `${name.trim()} updated.`,
    );
    setBusy(false);
    if (ok) onClose();
  };

  const remove = async () => {
    const okConfirm = await confirm({
      title: `Delete ${item.name}?`,
      body: "This removes the dish from the stall menu permanently.",
      action: "Delete",
    });
    if (!okConfirm) return;
    setBusy(true);
    const ok = await run(() => api.deleteMenuItem(item.id), `${item.name} deleted.`);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Drawer
      title={item.name}
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => void remove()} disabled={busy}>Delete</Button>
          <Button variant="primary" type="submit" form="edit-menu-form" busy={busy}>Save changes</Button>
        </>
      }
    >
      <form id="edit-menu-form" onSubmit={submit} className="space-y-4">
        <p className="text-xs font-semibold text-muted">{stallName} · Updated {when(item.updated_at)}</p>
        <PhotoPicker label="dish photo" value={image} onUploaded={setImage} className="aspect-video" />
        <Field label="Dish name"><input className="input" required maxLength={140} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)"><input className="input" type="number" required min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          <Field label="Diet">
            <select className="input" value={diet} onChange={(e) => setDiet(e.target.value as Diet)}>
              <option value="veg">Veg</option>
              <option value="nonveg">Non-veg</option>
              <option value="egg">Egg</option>
            </select>
          </Field>
        </div>
        <Field label="Section"><input className="input" maxLength={60} value={section} onChange={(e) => setSection(e.target.value)} /></Field>
        <Field label="Description"><textarea className="input" rows={3} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="space-y-2">
          <div className="flex items-center justify-between"><span className="font-semibold">Available now</span><Switch label="Available" checked={available} onChange={setAvailable} /></div>
          <div className="flex items-center justify-between"><span className="font-semibold">Popular</span><Switch label="Popular" checked={popular} onChange={setPopular} /></div>
          <div className="flex items-center justify-between"><span className="font-semibold">Featured</span><Switch label="Featured" checked={featured} onChange={setFeatured} /></div>
        </div>
      </form>
    </Drawer>
  );
}

export function Menu() {
  const { menu, stalls, run } = useStore();
  const [search, setSearch] = useState("");
  const [stallId, setStallId] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState("");
  const [adding, setAdding] = useState(false);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle title="Menus" sub={`${menu.length} items · ${menu.filter((m) => !m.available).length} sold out`} />
        <Button variant="primary" onClick={() => setAdding(true)}>
          <PlusIcon size={16} weight="bold" /> Add menu items
        </Button>
      </div>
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
              <Button variant="ghost" onClick={() => setOpen(m.id)} aria-label={`Edit ${m.name}`}>Edit</Button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title="No menu items found"
          body="Add menu items to any stall using the Add menu items button above."
        />
      )}
      {shown.length > limit && <Button onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit} left)</Button>}
      {adding && <AddMenuDrawer initialStallId={stallId} onClose={() => setAdding(false)} />}
      {selected && <EditMenuDrawer key={selected.id} item={selected} stallName={stallName(selected.stall_id)} onClose={() => setOpen("")} />}
    </div>
  );
}
