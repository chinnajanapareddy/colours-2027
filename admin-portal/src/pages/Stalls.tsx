import { useState, type FormEvent } from "react";
import { Button, Chips, Drawer, Empty, Field, PageTitle, PhotoPicker, Switch } from "../components/ui";
import { api, type Stall, type StallPatch } from "../lib/api";
import { managersOf, stallLabel } from "../lib/derive";
import { useStore } from "../lib/store";

const STATUS: Record<Stall["status"], [string, string]> = { active: ["Active", "is-live"], pending: ["Pending", "is-pending"], suspended: ["Suspended", "is-rejected"] };
const ALLOCATION: Record<Stall["allocation_status"], string> = { confirmed: "Confirmed", pending_allocation: "Pending allocation", suspended: "Suspended" };
const CATEGORY: Record<Stall["main_category"], string> = { food: "Food", games: "Games", unassigned: "Unassigned" };

const Options = ({ from }: { from: Record<string, string> }) => Object.entries(from).map(([v, l]) => <option key={v} value={v}>{l}</option>);

function toForm(s: Stall) {
  return {
    name: s.name,
    vendor: s.vendor,
    tagline: s.tagline,
    description: s.description,
    image: s.image,
    mainCategory: s.main_category,
    status: s.status,
    allocationStatus: s.allocation_status,
    featured: s.featured,
    popular: s.popular,
    gameName: s.game_name ?? "",
    gameRules: s.game_rules ?? "",
    gameDuration: s.game_duration ?? "",
    gamePrice: s.game_price == null ? "" : String(s.game_price),
  };
}

function StallEditor({ stall, onClose }: { stall: Stall; onClose: () => void }) {
  const { managers, run, confirm } = useStore();
  const [form, setForm] = useState(() => toForm(stall));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const owners = managersOf(stall, managers);

  // Send only what changed, so untouched fields are never overwritten.
  const original = toForm(stall);
  const changes: Record<string, unknown> = {};
  for (const key of Object.keys(form) as Array<keyof typeof form>) {
    if (form[key] === original[key]) continue;
    const value = form[key];
    if (key === "gamePrice") changes[key] = value === "" ? null : Number(value);
    else if (key.startsWith("game")) changes[key] = value || null;
    else changes[key] = value;
  }
  const dirty = Object.keys(changes).length > 0;

  const close = async () => {
    if (!dirty || (await confirm({ title: "Discard unsaved changes?", body: "Your edits have not been saved yet.", action: "Discard" }))) onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const suspending = changes.status === "suspended" || changes.allocationStatus === "suspended";
    if (suspending && !(await confirm({ title: `Suspend ${stall.name}?`, body: "The stall is removed from the public site until it is active again.", action: "Suspend" }))) return;
    // The server derives status from allocation unless both are sent.
    const patch = "allocationStatus" in changes ? { ...changes, status: form.status } : changes;
    setBusy(true);
    const ok = await run(() => api.updateStall(stall.id, patch as StallPatch), "Stall updated.");
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Drawer
      title={stallLabel(stall)}
      onClose={() => void close()}
      footer={
        <>
          <Button onClick={() => void close()}>Cancel</Button>
          <Button variant="primary" type="submit" form="stall-form" busy={busy} disabled={!dirty}>Save changes</Button>
        </>
      }
    >
      <div className="mb-5 rounded-2xl bg-soft p-4">
        <p className="text-sm font-semibold">Ownership</p>
        {owners.length ? (
          owners.map((m) => (
            <p key={m.id} className="text-sm">
              <a className="font-semibold text-brand underline underline-offset-4" href={`#/managers/${m.id}`}>{m.full_name}</a>
              {m.status === "suspended" && " (suspended)"} · {m.email}
              {stall.owner_id === m.id && " · recorded owner"}
            </p>
          ))
        ) : (
          <p className="text-sm text-muted">No manager. <a className="underline underline-offset-4" href="#/managers">Assign one from Managers.</a></p>
        )}
      </div>
      <form id="stall-form" onSubmit={submit} className="space-y-4">
        <PhotoPicker label="cover" value={form.image} onUploaded={(url) => set("image", url)} className="aspect-video" />
        <Field label="Stall name"><input className="input" required minLength={2} maxLength={160} value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Vendor"><input className="input" required minLength={2} maxLength={160} value={form.vendor} onChange={(e) => set("vendor", e.target.value)} /></Field>
        <Field label="Tagline"><input className="input" maxLength={240} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
        <Field label="Description"><textarea className="input" rows={4} maxLength={2000} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status"><select className="input" value={form.status} onChange={(e) => set("status", e.target.value as Stall["status"])}><Options from={{ active: "Active", pending: "Pending", suspended: "Suspended" }} /></select></Field>
          <Field label="Allocation"><select className="input" value={form.allocationStatus} onChange={(e) => set("allocationStatus", e.target.value as Stall["allocation_status"])}><Options from={ALLOCATION} /></select></Field>
        </div>
        <Field label="Category"><select className="input" value={form.mainCategory} onChange={(e) => set("mainCategory", e.target.value as Stall["main_category"])}><Options from={CATEGORY} /></select></Field>
        {(["featured", "popular"] as const).map((key) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <span className="font-semibold capitalize">{key}</span>
            <Switch label={key} checked={form[key]} onChange={(v) => set(key, v)} />
          </div>
        ))}
        {form.mainCategory === "games" && (
          <>
            <Field label="Game name"><input className="input" maxLength={160} value={form.gameName} onChange={(e) => set("gameName", e.target.value)} /></Field>
            <Field label="Game rules"><textarea className="input" rows={3} maxLength={2000} value={form.gameRules} onChange={(e) => set("gameRules", e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Play time"><input className="input" maxLength={100} value={form.gameDuration} onChange={(e) => set("gameDuration", e.target.value)} /></Field>
              <Field label="Price (₹)"><input className="input" type="number" min={0} step="any" value={form.gamePrice} onChange={(e) => set("gamePrice", e.target.value)} /></Field>
            </div>
          </>
        )}
      </form>
    </Drawer>
  );
}

type Filter = "all" | "assigned" | "unassigned" | "active" | "pending" | "suspended";
const FILTERS: Array<[Filter, string]> = [["all", "All"], ["assigned", "Assigned"], ["unassigned", "Unassigned"], ["active", "Active"], ["pending", "Pending"], ["suspended", "Suspended"]];

export function Stalls({ initial }: { initial: string }) {
  const { stalls, managers, menu } = useStore();
  const [filter, setFilter] = useState<Filter>(FILTERS.find(([id]) => id === initial)?.[0] ?? "all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState("");

  const shown = stalls.filter((s) => {
    const owned = managersOf(s, managers).length > 0;
    const matches = filter === "all" || (filter === "assigned" ? owned : filter === "unassigned" ? !owned : s.status === filter);
    return matches && `${stallLabel(s)} ${s.vendor}`.toLowerCase().includes(search.toLowerCase());
  });
  const selected = stalls.find((s) => s.id === open);

  return (
    <div className="space-y-5">
      <PageTitle title="Stalls" sub={`${stalls.length} stall records. Empty ground slots have no record and aren't listed.`} />
      <input className="input" type="search" placeholder="Search by number, name or vendor" aria-label="Search stalls" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Chips value={filter} onChange={setFilter} options={FILTERS} />
      {shown.length ? (
        <ul className="card rows">
          {shown.map((s) => {
            const owners = managersOf(s, managers);
            return (
              <li key={s.id} className="row">
                <img src={s.image} alt="" loading="lazy" className="size-16 rounded-xl object-cover" />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-bold">{stallLabel(s)}</p>
                  <p className="text-sm text-muted">{s.vendor} · {CATEGORY[s.main_category]} · {menu.filter((m) => m.stall_id === s.id).length} menu items</p>
                  <p className="text-sm">{owners.length ? owners.map((m) => m.full_name).join(", ") : "No manager"}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`status self-end ${STATUS[s.status][1]}`}>{STATUS[s.status][0]}</span>
                  <span className="text-xs text-muted">{ALLOCATION[s.allocation_status]}</span>
                </div>
                <Button onClick={() => setOpen(s.id)} aria-label={`Edit ${s.name}`}>Edit</Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No stalls found" body="Try a different search or filter." />
      )}
      {selected && <StallEditor key={selected.id} stall={selected} onClose={() => setOpen("")} />}
    </div>
  );
}
