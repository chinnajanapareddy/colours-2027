import { CopyIcon, PlusIcon } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import { Button, Chips, Drawer, Empty, Field, PageTitle } from "../components/ui";
import { api, type Manager } from "../lib/api";
import { stallLabel } from "../lib/derive";
import { useStore } from "../lib/store";

const MAX_STALLS = 10;

/** 14 characters without look-alikes, from the browser's secure random generator. */
function temporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const limit = 256 - (256 % alphabet.length);
  let out = "";
  while (out.length < 14) {
    for (const byte of crypto.getRandomValues(new Uint8Array(14))) {
      if (byte < limit && out.length < 14) out += alphabet[byte % alphabet.length];
    }
  }
  return out;
}

function StallChecklist({ selected, onChange, managerId }: { selected: string[]; onChange: (ids: string[]) => void; managerId?: string }) {
  const { stalls, managers } = useStore();
  const [search, setSearch] = useState("");
  const shown = stalls.filter((s) => `${stallLabel(s)} ${s.vendor}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">Stalls ({selected.length}/{MAX_STALLS})</legend>
      <input className="input" type="search" placeholder="Search stalls" aria-label="Search stalls" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="rows max-h-80 overflow-y-auto rounded-2xl border border-line">
        {shown.map((s) => {
          const checked = selected.includes(s.id);
          const others = managers.filter((m) => m.id !== managerId && m.assignedStallIds.includes(s.id));
          return (
            <li key={s.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-3">
                <input
                  type="checkbox"
                  className="check"
                  checked={checked}
                  disabled={!checked && selected.length >= MAX_STALLS}
                  onChange={() => onChange(checked ? selected.filter((x) => x !== s.id) : [...selected, s.id])}
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{stallLabel(s)}</span>
                  <span className="block text-xs text-muted">{others.length ? `Managed by ${others.map((m) => m.full_name).join(", ")}` : "No other manager"}</span>
                </span>
              </label>
            </li>
          );
        })}
        {!shown.length && <li className="row text-sm text-muted">No stalls match.</li>}
      </ul>
    </fieldset>
  );
}

function CreateManager({ onClose }: { onClose: () => void }) {
  const { say, reload } = useStore();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [stallIds, setStallIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const password = temporaryPassword();
    try {
      await api.createManager({ email: email.trim(), password, fullName: fullName.trim(), mobile: mobile.trim() || undefined, stallIds });
      setCreated({ email: email.trim().toLowerCase(), password });
      await reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create the account.";
      // The API reports a duplicate mobile number with its duplicate-email message.
      say(/already exists/.test(message) && mobile ? "That email or mobile number is already used by another account." : message, "error");
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const text = `COLOURS 2027 Stall Portal\nEmail: ${created.email}\nTemporary password: ${created.password}`;
    return (
      <Drawer title="Account created" onClose={onClose} footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
        <div className="space-y-4">
          <p className="font-semibold text-bad">Copy these now. The password is not stored here and cannot be shown again.</p>
          <p className="text-sm font-semibold">Email<code className="secret mt-1">{created.email}</code></p>
          <p className="text-sm font-semibold">Temporary password<code data-testid="temp-password" className="secret mt-1">{created.password}</code></p>
          <Button onClick={() => void navigator.clipboard.writeText(text).then(() => say("Copied."), () => say("Copying is blocked. Select the text instead.", "error"))}>
            <CopyIcon size={18} weight="bold" /> Copy sign-in details
          </Button>
          <p className="text-sm text-muted">Send them privately. Ask the manager to change the password under Account in the Stall Portal; the system does not force it.</p>
        </div>
      </Drawer>
    );
  }

  return (
    <Drawer
      title="New manager"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="new-manager" busy={busy}>Create account</Button>
        </>
      }
    >
      <form id="new-manager" onSubmit={submit} className="space-y-4">
        <Field label="Full name"><input className="input" required minLength={2} maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
        <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Mobile (optional)"><input className="input" type="tel" maxLength={20} value={mobile} onChange={(e) => setMobile(e.target.value)} /></Field>
        <p className="text-sm text-muted">A temporary password is generated when you create the account.</p>
        <StallChecklist selected={stallIds} onChange={setStallIds} />
      </form>
    </Drawer>
  );
}

function ManagerDetail({ manager, onClose }: { manager: Manager; onClose: () => void }) {
  const { stalls, managers, run, confirm } = useStore();
  const [selected, setSelected] = useState(manager.assignedStallIds);
  const [takeOver, setTakeOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const added = selected.filter((id) => !manager.assignedStallIds.includes(id));
  const previous = managers.filter((m) => m.id !== manager.id && m.assignedStallIds.some((id) => added.includes(id)));
  const changed = added.length > 0 || selected.length !== manager.assignedStallIds.length;
  const owned = stalls.filter((s) => s.owner_id === manager.id);
  const suspended = manager.status === "suspended";

  const save = async () => {
    setBusy(true);
    const ok = await run(async () => {
      // Assign first, so a failure part-way never leaves a stall with no manager.
      await api.setManagerStalls(manager.id, selected);
      if (takeOver) {
        for (const other of previous) await api.setManagerStalls(other.id, other.assignedStallIds.filter((id) => !added.includes(id)));
      }
    }, "Stall assignments saved.");
    setBusy(false);
    if (ok) onClose();
  };

  const toggleStatus = async () => {
    const next = suspended ? "active" : "suspended";
    if (next === "suspended" && !(await confirm({ title: `Suspend ${manager.full_name}?`, body: "They are signed out of the Stall Portal and cannot sign in until you reactivate the account.", action: "Suspend" }))) return;
    await run(() => api.setManagerStatus(manager.id, next), next === "active" ? "Account reactivated." : "Account suspended.");
  };

  return (
    <Drawer
      title={manager.full_name}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button variant="primary" onClick={() => void save()} busy={busy} disabled={!changed}>Save assignments</Button>
        </>
      }
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Email</dt><dd className="break-all">{manager.email}</dd>
          <dt className="text-muted">Mobile</dt><dd>{manager.mobile || "Not set"}</dd>
          <dt className="text-muted">Account</dt><dd>{suspended ? "Suspended" : "Active"}</dd>
        </dl>
        <p className="text-xs text-muted">Name, email, mobile and password can't be changed from here yet; the server has no admin endpoint for it. Managers edit their name and mobile in the Stall Portal.</p>
        <Button variant={suspended ? "primary" : "ghost"} onClick={() => void toggleStatus()}>{suspended ? "Reactivate account" : "Suspend account"}</Button>
        {owned.length > 0 && <p className="text-sm">Also recorded as owner of: {owned.map(stallLabel).join(", ")}. Ownership keeps access even if unassigned.</p>}
        <StallChecklist selected={selected} onChange={setSelected} managerId={manager.id} />
        {previous.length > 0 && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="check mt-0.5" checked={takeOver} onChange={(e) => setTakeOver(e.target.checked)} />
            <span>Reassign: also remove the newly added stalls from {previous.map((m) => m.full_name).join(", ")}</span>
          </label>
        )}
      </div>
    </Drawer>
  );
}

export function Managers({ openId }: { openId: string }) {
  const { managers, stalls } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "suspended">("all");
  const [open, setOpen] = useState(openId);
  const [creating, setCreating] = useState(false);

  const shown = managers.filter(
    (m) => (filter === "all" || m.status === filter) && `${m.full_name} ${m.email} ${m.mobile ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );
  const selected = managers.find((m) => m.id === open);
  const names = (ids: string[]) => ids.map((id) => stallLabel(stalls.find((s) => s.id === id))).join(", ");

  return (
    <div className="space-y-5">
      <PageTitle title="Managers" sub={`${managers.length} stall manager accounts`} actions={<Button variant="primary" onClick={() => setCreating(true)}><PlusIcon size={18} weight="bold" /> New manager</Button>} />
      <input className="input" type="search" placeholder="Search by name, email or mobile" aria-label="Search managers" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Chips value={filter} onChange={setFilter} options={[["all", "All"], ["active", "Active"], ["suspended", "Suspended"]]} />
      {shown.length ? (
        <ul className="card rows">
          {shown.map((m) => (
            <li key={m.id} className="row">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-bold">{m.full_name}</p>
                <p className="break-all text-sm text-muted">{m.email}</p>
                <p className="text-sm">{m.assignedStallIds.length ? names(m.assignedStallIds) : "No stalls assigned"}</p>
              </div>
              <span className={`status self-center ${m.status === "active" ? "is-live" : "is-rejected"}`}>{m.status === "active" ? "Active" : "Suspended"}</span>
              <Button onClick={() => setOpen(m.id)} aria-label={`Manage ${m.full_name}`}>Manage</Button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No managers found" body={managers.length ? "Try a different search or filter." : "Create the first stall manager account."} />
      )}
      {creating && <CreateManager onClose={() => setCreating(false)} />}
      {selected && <ManagerDetail key={selected.id + selected.assignedStallIds.join()} manager={selected} onClose={() => setOpen("")} />}
    </div>
  );
}
