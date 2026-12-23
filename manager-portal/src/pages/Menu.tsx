import { CopyIcon, MagnifyingGlassIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Chips, DietMark, Drawer, Empty, Field, PageTitle, PhotoPicker, Switch, cx } from "../components/ui";
import { api, type Diet, type MenuInput, type MenuItem } from "../lib/api";
import { rupees } from "../lib/festival";
import { useStore } from "../lib/store";

type Filter = "all" | "available" | "soldout" | "nophoto";

const blank: MenuInput = { name: "", price: 0, diet: "veg", section: "Mains", description: "", image: null, available: true, popular: false, featured: false };

const toInput = ({ name, price, diet, section, description, image, available, popular, featured }: MenuItem): MenuInput => ({
  name, price, diet, section, description, image: image ?? null, available, popular, featured,
});

export function Menu() {
  const { stall, menu, putItem, dropItem, run, confirm } = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<{ id: string | null; values: MenuInput } | null>(null);
  const [bulk, setBulk] = useState(false);
  if (!stall) return null;

  const matches = menu.filter((m) => {
    if (filter === "available" && !m.available) return false;
    if (filter === "soldout" && m.available) return false;
    if (filter === "nophoto" && m.image) return false;
    return `${m.name} ${m.section}`.toLowerCase().includes(query.trim().toLowerCase());
  });
  const sections = [...new Set(menu.map((m) => m.section))].sort();
  const soldOut = menu.filter((m) => !m.available).length;
  const addNew = () => setEditing({ id: null, values: blank });

  const update = (item: MenuItem, patch: Partial<MenuInput>, message: string) =>
    run(async () => putItem(await api.updateItem(item.id, patch)), message);

  const remove = async (item: MenuItem) => {
    if (!(await confirm({ title: `Delete ${item.name}?`, body: "It will disappear from your public menu. This cannot be undone.", action: "Delete" }))) return;
    await run(async () => {
      await api.deleteItem(item.id);
      dropItem(item.id);
    }, `${item.name} deleted.`);
  };

  const setAll = async (available: boolean) => {
    const targets = menu.filter((m) => m.available !== available);
    const title = available ? "Mark everything available?" : "Mark everything sold out?";
    if (!(await confirm({ title, body: `This updates ${targets.length} items on your public menu.`, action: "Update all" }))) return;
    setBulk(true);
    await run(async () => {
      for (const item of targets) putItem(await api.updateItem(item.id, { available }));
    }, available ? "Everything is available." : "Everything is marked sold out.");
    setBulk(false);
  };

  return (
    <div className="space-y-5">
      <PageTitle
        title="Menu"
        sub={`${menu.length} items · ${soldOut} sold out`}
        actions={
          <Button variant="primary" onClick={addNew}>
            <PlusIcon size={18} weight="bold" /> Add item
          </Button>
        }
      />

      {menu.length === 0 ? (
        <Empty title="Your menu is empty" body="Add your dishes and drinks with a price and photo so visitors can find them." action={<Button variant="primary" onClick={addNew}>Add your first item</Button>} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-56 flex-1">
              <span className="sr-only">Search menu</span>
              <MagnifyingGlassIcon size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search dishes or sections" className="input !pl-11" />
            </label>
            <Chips value={filter} onChange={setFilter} options={[["all", "All"], ["available", "Available"], ["soldout", "Sold out"], ["nophoto", "No photo"]]} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" busy={bulk} disabled={soldOut === 0} onClick={() => void setAll(true)}>Mark all available</Button>
            <Button variant="ghost" disabled={bulk || soldOut === menu.length} onClick={() => void setAll(false)}>Mark all sold out</Button>
          </div>

          {matches.length === 0 && <p className="card p-6 text-center text-muted">Nothing matches that search or filter.</p>}

          {sections.map((section) => {
            const rows = matches.filter((m) => m.section === section);
            if (!rows.length) return null;
            return (
              <section key={section}>
                <h2 className="mb-2 text-lg font-bold">{section} <span className="text-sm font-normal text-muted">{rows.length}</span></h2>
                <ul className="grid gap-3">
                  {rows.map((item) => (
                    <li key={item.id} className={cx("card lift flex flex-wrap items-center gap-x-4 gap-y-3 p-3", !item.available && "is-soldout")}>
                      <div className="w-20 shrink-0">
                        <PhotoPicker label="photo" value={item.image} className="compact size-20" onUploaded={(image) => update(item, { image }, "Photo updated.")} />
                      </div>
                      <div className="min-w-40 flex-1">
                        <p className="flex items-center gap-2 font-bold"><DietMark diet={item.diet} /> <span className="truncate">{item.name}</span></p>
                        {item.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{item.description}</p>}
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <InlinePrice item={item} onSave={(price) => update(item, { price }, `${item.name} is now ${rupees(price)}.`)} />
                          {item.popular && <span className="tag">Popular</span>}
                          {item.featured && <span className="tag">Featured</span>}
                        </div>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <span className="w-18 text-right text-xs font-semibold text-muted">{item.available ? "Available" : "Sold out"}</span>
                        <Switch checked={item.available} label={`${item.name} available`} onChange={(available) => void update(item, { available }, `${item.name} is ${available ? "available" : "sold out"}.`)} />
                        <button type="button" className="icon-btn" aria-label={`Edit ${item.name}`} title="Edit" onClick={() => setEditing({ id: item.id, values: toInput(item) })}><PencilSimpleIcon size={20} /></button>
                        <button type="button" className="icon-btn" aria-label={`Duplicate ${item.name}`} title="Duplicate" onClick={() => setEditing({ id: null, values: { ...toInput(item), name: `${item.name} (copy)` } })}><CopyIcon size={20} /></button>
                        <button type="button" className="icon-btn danger" aria-label={`Delete ${item.name}`} title="Delete" onClick={() => void remove(item)}><TrashIcon size={20} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}

      {editing && <ItemDrawer key={editing.id ?? "new"} stallId={stall.id} itemId={editing.id} initial={editing.values} sections={sections} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Tap the price, type, press Enter. Festival prices change often. */
function InlinePrice({ item, onSave }: { item: MenuItem; onSave: (price: number) => Promise<boolean> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  const commit = () => {
    const price = Number(draft);
    if (!cancelled.current && draft?.trim() && Number.isFinite(price) && price >= 0 && price !== item.price) void onSave(price);
    setDraft(null);
  };

  if (draft === null) {
    return (
      <button type="button" className="price" aria-label={`Price ${rupees(item.price)}, change`} title="Change price" onClick={() => { cancelled.current = false; setDraft(String(item.price)); }}>
        {rupees(item.price)} <PencilSimpleIcon size={13} />
      </button>
    );
  }
  return (
    <input
      autoFocus
      type="number"
      min={0}
      step="0.01"
      inputMode="decimal"
      aria-label={`Price of ${item.name}`}
      value={draft}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") { cancelled.current = true; e.currentTarget.blur(); }
      }}
      className="input !min-h-9 !w-28 !py-1"
    />
  );
}

function ItemDrawer({ stallId, itemId, initial, sections, onClose }: { stallId: string; itemId: string | null; initial: MenuInput; sections: string[]; onClose: () => void }) {
  const { putItem, run, setDirty, leaveGuard } = useStore();
  const [start, setStart] = useState(initial);
  const [values, setValues] = useState(initial);
  const [price, setPrice] = useState(initial.name ? String(initial.price) : "");
  const [busy, setBusy] = useState(false);
  const another = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(values) !== JSON.stringify(start) || price !== (start.name ? String(start.price) : "");
  const set = <K extends keyof MenuInput>(key: K, value: MenuInput[K]) => setValues((v) => ({ ...v, [key]: value }));

  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);

  const close = async () => {
    if (await leaveGuard()) onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body: MenuInput = {
      ...values,
      name: values.name.trim(),
      section: values.section.trim() || "Mains",
      description: values.description.trim(),
      price: Number(price),
    };
    const ok = await run(async () => putItem(itemId ? await api.updateItem(itemId, body) : await api.createItem(stallId, body)), itemId ? "Item saved." : `${body.name} added.`);
    setBusy(false);
    if (!ok) return;
    setDirty(false);
    if (another.current) {
      const next = { ...blank, section: body.section, diet: body.diet };
      setStart(next);
      setValues(next);
      setPrice("");
      nameRef.current?.focus();
    } else onClose();
  };

  return (
    <Drawer
      title={itemId ? "Edit item" : "New item"}
      onClose={() => void close()}
      footer={
        <>
          {!itemId && <Button type="submit" form="item-form" disabled={busy} onClick={() => (another.current = true)}>Save & add another</Button>}
          <Button type="submit" form="item-form" variant="primary" busy={busy} onClick={() => (another.current = false)}>{itemId ? "Save item" : "Add item"}</Button>
        </>
      }
    >
      <form id="item-form" onSubmit={submit} className="space-y-4">
        <PhotoPicker label="photo" value={values.image} className="aspect-video" onUploaded={(url) => set("image", url)} onRemove={() => set("image", null)} />
        <Field label="Item name">
          <input ref={nameRef} required maxLength={120} value={values.name} onChange={(e) => set("name", e.target.value)} className="input" placeholder="Chicken Dum Biryani" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)">
            <input required type="number" min={0} step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="input" />
          </Field>
          <Field label="Section">
            <input list="sections" maxLength={60} value={values.section} onChange={(e) => set("section", e.target.value)} className="input" />
            <datalist id="sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Food type</legend>
          <Chips<Diet> value={values.diet} onChange={(d) => set("diet", d)} options={[["veg", "Veg"], ["nonveg", "Non-veg"], ["egg", "Egg"]]} />
        </fieldset>
        <Field label="Description" count={[values.description.length, 400]}>
          <textarea rows={3} maxLength={400} value={values.description} onChange={(e) => set("description", e.target.value)} className="input" />
        </Field>
        {([["available", "Available now"], ["popular", "Popular pick"], ["featured", "Featured"]] as const).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <span className="font-semibold">{label}</span>
            <Switch label={label} checked={values[key]} onChange={(v) => set(key, v)} />
          </div>
        ))}
      </form>
    </Drawer>
  );
}
