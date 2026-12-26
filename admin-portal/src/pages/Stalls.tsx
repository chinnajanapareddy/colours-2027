import { useState, type FormEvent } from "react";
import { Button, Chips, Drawer, Empty, Field, PageTitle, PhotoPicker, Switch } from "../components/ui";
import { api, type Stall, type StallPatch } from "../lib/api";
import { managersOf, stallLabel } from "../lib/derive";
import { useStore } from "../lib/store";
import { AddMenuDrawer } from "./Menu";

const STATUS: Record<Stall["status"], [string, string]> = { active: ["Active", "is-live"], pending: ["Pending", "is-pending"], suspended: ["Suspended", "is-rejected"] };
const ALLOCATION: Record<Stall["allocation_status"], string> = { confirmed: "Confirmed", pending_allocation: "Pending allocation", suspended: "Suspended" };
const CATEGORY: Record<Stall["main_category"], string> = { food: "Food", games: "Games", unassigned: "Unassigned" };

const Options = ({ from }: { from: Record<string, string> }) => Object.entries(from).map(([v, l]) => <option key={v} value={v}>{l}</option>);

const STALL_NUMBERS = Array.from({ length: 152 }, (_, i) => String(i + 1).padStart(3, "0"));

function toForm(s: Stall) {
  return {
    stallNumber: (s.stall_number ?? "").padStart(3, "0").replace(/^000$/, ""),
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
        <Field label="Stall number (map slot)">
          <select className="input" value={form.stallNumber} onChange={(e) => set("stallNumber", e.target.value)}>
            <option value="">Unassigned</option>
            {form.stallNumber && !STALL_NUMBERS.includes(form.stallNumber) && (
              <option value={form.stallNumber}>#{form.stallNumber}</option>
            )}
            {STALL_NUMBERS.map((n) => (
              <option key={n} value={n}>Stall #{n}</option>
            ))}
          </select>
        </Field>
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
type CategoryFilter = "all" | Stall["main_category"];
const FILTERS: Array<[Filter, string]> = [["all", "All"], ["assigned", "Assigned"], ["unassigned", "Unassigned"], ["active", "Active"], ["pending", "Pending"], ["suspended", "Suspended"]];
const CATEGORY_FILTERS: Array<[CategoryFilter, string]> = [["all", "All categories"], ["food", "Food"], ["games", "Games"], ["unassigned", "Unassigned"]];

export function Stalls({ initial }: { initial: string }) {
  const { stalls, managers, menu, run, confirm } = useStore();
  const [filter, setFilter] = useState<Filter>(FILTERS.find(([id]) => id === initial)?.[0] ?? "all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState("");
  const [menuForStallId, setMenuForStallId] = useState("");
  const [savingId, setSavingId] = useState("");

  const shown = stalls.filter((s) => {
    const owned = managersOf(s, managers).length > 0;
    const matchesStatus = filter === "all" || (filter === "assigned" ? owned : filter === "unassigned" ? !owned : s.status === filter);
    const matchesCategory = categoryFilter === "all" || s.main_category === categoryFilter;
    return matchesStatus && matchesCategory && `${stallLabel(s)} ${s.vendor}`.toLowerCase().includes(search.toLowerCase());
  });
  const selected = stalls.find((s) => s.id === open);

  const quickUpdate = async (stall: Stall, patch: StallPatch, label: string) => {
    if (patch.status === "suspended" || patch.allocationStatus === "suspended") {
      const ok = await confirm({
        title: `Suspend ${stall.name}?`,
        body: "The stall is removed from the public site until it is active again.",
        action: "Suspend",
      });
      if (!ok) return;
    }
    setSavingId(stall.id);
    await run(() => api.updateStall(stall.id, patch), label);
    setSavingId("");
  };

  const activeCount = stalls.filter((s) => s.status === "active").length;
  const pendingCount = stalls.filter((s) => s.status === "pending").length;
  const suspendedCount = stalls.filter((s) => s.status === "suspended").length;

  return (
    <div className="space-y-5">
      <PageTitle
        title="Stalls"
        sub={`All ${stalls.length} festival stalls (${activeCount} active · ${pendingCount} pending · ${suspendedCount} suspended). Update any stall directly below or click Edit for full details.`}
      />
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <input className="input" type="search" placeholder="Search by number, name or vendor" aria-label="Search stalls" value={search} onChange={(e) => setSearch(e.target.value)} />
        <p className="text-sm font-semibold text-muted">Showing {shown.length} of {stalls.length} stalls</p>
      </div>
      <div className="space-y-2">
        <Chips value={filter} onChange={setFilter} options={FILTERS} />
        <Chips value={categoryFilter} onChange={setCategoryFilter} options={CATEGORY_FILTERS} />
      </div>
      {shown.length ? (
        <ul className="card rows">
          {shown.map((s) => {
            const owners = managersOf(s, managers);
            const isSaving = savingId === s.id;
            return (
              <li key={s.id} className="row flex-wrap items-center gap-3">
                {s.image ? (
                  <img src={s.image} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover bg-soft" />
                ) : (
                  <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-soft text-xs font-bold text-muted">
                    #{s.stall_number || "—"}
                  </div>
                )}
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold">{stallLabel(s)}</p>
                    <span className={`status ${STATUS[s.status][1]}`}>{STATUS[s.status][0]}</span>
                  </div>
                  <p className="text-sm text-muted">{s.vendor} · {CATEGORY[s.main_category]} · {menu.filter((m) => m.stall_id === s.id).length} menu items</p>
                  <p className="text-xs text-muted">{owners.length ? `Manager: ${owners.map((m) => m.full_name).join(", ")}` : "No manager assigned"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="input h-9 w-auto py-1 text-xs font-semibold"
                    aria-label={`Stall number for ${s.name}`}
                    disabled={isSaving}
                    value={s.stall_number || ""}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      void quickUpdate(s, { stallNumber: e.target.value }, `${s.name} assigned to Stall #${e.target.value}.`);
                    }}
                  >
                    <option value="">No #</option>
                    {s.stall_number && !STALL_NUMBERS.includes(s.stall_number) && (
                      <option value={s.stall_number}>#{s.stall_number}</option>
                    )}
                    {STALL_NUMBERS.map((n) => (
                      <option key={n} value={n}>#{n}</option>
                    ))}
                  </select>
                  <select
                    className="input h-9 w-auto py-1 text-xs"
                    aria-label={`Category for ${s.name}`}
                    disabled={isSaving}
                    value={s.main_category}
                    onChange={(e) => void quickUpdate(s, { mainCategory: e.target.value as Stall["main_category"] }, `${stallLabel(s)} category updated.`)}
                  >
                    <Options from={CATEGORY} />
                  </select>
                  <select
                    className="input h-9 w-auto py-1 text-xs"
                    aria-label={`Allocation for ${s.name}`}
                    disabled={isSaving}
                    value={s.allocation_status}
                    onChange={(e) => {
                      const allocationStatus = e.target.value as Stall["allocation_status"];
                      const status: Stall["status"] = allocationStatus === "confirmed" ? "active" : allocationStatus === "suspended" ? "suspended" : "pending";
                      void quickUpdate(s, { allocationStatus, status }, `${stallLabel(s)} allocation updated.`);
                    }}
                  >
                    <Options from={ALLOCATION} />
                  </select>
                  <select
                    className="input h-9 w-auto py-1 text-xs"
                    aria-label={`Status for ${s.name}`}
                    disabled={isSaving}
                    value={s.status}
                    onChange={(e) => void quickUpdate(s, { status: e.target.value as Stall["status"] }, `${stallLabel(s)} status updated.`)}
                  >
                    <Options from={{ active: "Active", pending: "Pending", suspended: "Suspended" }} />
                  </select>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void quickUpdate(s, { featured: !s.featured }, `${stallLabel(s)} ${s.featured ? "unfeatured" : "featured"}.`)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${s.featured ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:text-ink"}`}
                    aria-pressed={s.featured}
                  >
                    Featured
                  </button>
                  <Button onClick={() => setMenuForStallId(s.id)} aria-label={`Add menu to ${s.name}`} disabled={isSaving}>
                    + Menu
                  </Button>
                  <Button onClick={() => setOpen(s.id)} aria-label={`Edit ${s.name}`} disabled={isSaving}>
                    {isSaving ? "Saving..." : "Edit"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No stalls found" body="Try a different search or filter." />
      )}
      {selected && <StallEditor key={selected.id} stall={selected} onClose={() => setOpen("")} />}
      {menuForStallId && <AddMenuDrawer initialStallId={menuForStallId} onClose={() => setMenuForStallId("")} />}
    </div>
  );
}
