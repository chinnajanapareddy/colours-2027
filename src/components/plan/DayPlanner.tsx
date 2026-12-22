import { useState } from "react";
import { FESTIVAL_DAYS, categories } from "@/data";
import { buildDraft, type DraftOptions } from "@/lib/dayplan";
import { planStore, usePlan, type Plan } from "@/lib/plan";
import { AgentNotConnectedError, aiConnected, requestDayPlan } from "@/services/agents";
import { Icon } from "../ui/Icon";
import { Button, Chip, Field, inputCls } from "../ui/primitives";
import { toast } from "../ui/toast";

export const ACTIVITY_PREFS = [
  { id: "offers", label: "Hunt offers" },
  { id: "popular", label: "Crowd favourites" },
  { id: "sweet", label: "Sweet finish" },
  { id: "sip", label: "Sip & chill" },
  { id: "sharing", label: "Share plates" },
];

const last: { opts: DraftOptions | null } = { opts: null };

export type PlannerStatus = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "info"; message: string };

function applyDraft(opts: DraftOptions) {
  last.opts = opts;
  const items = buildDraft(opts).map((i, n) => ({ ...i, id: `d${Date.now()}${n}` }));
  const p: Plan = {
    date: opts.date,
    groupSize: opts.groupSize,
    budget: opts.budgetPerPerson,
    arrive: opts.arrive,
    depart: opts.depart,
    items,
    source: "draft",
  };
  planStore.replace(p);
  return items.length;
}

/** Re-run the last draft with a fresh seed. Returns false when there is nothing to regenerate. */
export function regenerateDraft(): boolean {
  if (!last.opts) return false;
  const n = applyDraft({ ...last.opts, seed: last.opts.seed + 1 });
  toast(n ? "Fresh draft ready" : "No stops fit that window");
  return true;
}

export function DayPlanner({ onDone }: { onDone?: () => void }) {
  const plan = usePlan();
  const [date, setDate] = useState(plan.date);
  const [arrive, setArrive] = useState(plan.arrive);
  const [depart, setDepart] = useState(plan.depart);
  const [budget, setBudget] = useState<string>(plan.budget ? String(plan.budget) : "");
  const [group, setGroup] = useState(plan.groupSize);
  const [diet, setDiet] = useState<"any" | "veg" | "nonveg" | "egg">("any");
  const [foods, setFoods] = useState<string[]>([]);
  const [acts, setActs] = useState<string[]>(["popular"]);
  const [status, setStatus] = useState<PlannerStatus>({ kind: "idle" });

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const timesOk = arrive < depart;
  const budgetNum = budget ? Math.max(0, Number(budget)) : null;

  const opts = (): DraftOptions => ({
    date,
    arrive,
    depart,
    budgetPerPerson: budgetNum,
    groupSize: group,
    diet,
    foodPreferences: foods,
    activityPreferences: acts,
    seed: Math.floor(Math.random() * 100000),
  });

  const draft = () => {
    if (!timesOk) return setStatus({ kind: "error", message: "Departure must be later than arrival." });
    const n = applyDraft(opts());
    setStatus(n ? { kind: "idle" } : { kind: "info", message: "No dishes fit those filters. Try widening your budget or diet." });
    if (n) {
      toast("Starter draft ready");
      onDone?.();
    }
  };

  const askAgent = async () => {
    if (!timesOk) return setStatus({ kind: "error", message: "Departure must be later than arrival." });
    setStatus({ kind: "loading" });
    try {
      const o = opts();
      const res = await requestDayPlan({
        date: o.date,
        arrive: o.arrive,
        depart: o.depart,
        budgetPerPerson: o.budgetPerPerson,
        groupSize: o.groupSize,
        diet: o.diet === "egg" ? "any" : o.diet,
        foodPreferences: o.foodPreferences,
        activityPreferences: o.activityPreferences,
      });
      planStore.replace({
        date: o.date,
        groupSize: o.groupSize,
        budget: o.budgetPerPerson,
        arrive: o.arrive,
        depart: o.depart,
        items: res.items.map((i, n) => ({ ...i, id: `a${Date.now()}${n}` })),
        source: "agent",
      });
      setStatus({ kind: "idle" });
      toast("Plan received from Day Plan Agent");
      onDone?.();
    } catch (e) {
      if (e instanceof AgentNotConnectedError) {
        setStatus({ kind: "info", message: "The Day Plan Agent isn’t connected yet, so no AI plan was requested. You can build a starter draft from festival data instead." });
      } else setStatus({ kind: "error", message: e instanceof Error ? e.message : "Couldn’t reach the Day Plan Agent." });
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        draft();
      }}
      className="card-fest space-y-6 p-5 sm:p-6"
      aria-label="Day plan preferences"
    >
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text)]" id="dp-date">
          Festival date
        </p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="dp-date">
          {FESTIVAL_DAYS.map((d) => (
            <button
              key={d.iso}
              type="button"
              role="radio"
              aria-checked={date === d.iso}
              onClick={() => setDate(d.iso)}
              className={`tap rounded-2xl border px-2 py-2.5 text-center transition-colors ${
                date === d.iso
                  ? "border-[#D94332] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--primary)]"
              }`}
            >
              <span className="block text-[0.62rem] font-bold uppercase tracking-wider opacity-75">Day {d.day}</span>
              <span className="block font-display text-base uppercase leading-tight">{d.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Arrive" htmlFor="dp-arrive">
          <input id="dp-arrive" type="time" value={arrive} onChange={(e) => setArrive(e.target.value)} className={inputCls} required />
        </Field>
        <Field label="Depart" htmlFor="dp-depart" error={!timesOk ? "Must be after arrival" : undefined}>
          <input id="dp-depart" type="time" value={depart} onChange={(e) => setDepart(e.target.value)} className={inputCls} required />
        </Field>
      </div>

      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <Field label="Budget per person (₹)" htmlFor="dp-budget" hint="Leave empty for no limit">
          <input id="dp-budget" inputMode="numeric" pattern="[0-9]*" value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="e.g. 300" className={inputCls} />
        </Field>
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text)]" id="dp-group">Group</p>
          <div className="flex min-h-11 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1" role="group" aria-labelledby="dp-group">
            <button type="button" aria-label="Decrease group size" onClick={() => setGroup((g) => Math.max(1, g - 1))} className="tap grid size-9 place-items-center rounded-lg hover:bg-[var(--bg)]">
              <Icon name="minus" size={15} stroke={2.5} />
            </button>
            <span className="w-7 text-center font-display text-lg text-[var(--primary)]" aria-live="polite">{group}</span>
            <button type="button" aria-label="Increase group size" onClick={() => setGroup((g) => Math.min(20, g + 1))} className="tap grid size-9 place-items-center rounded-lg hover:bg-[var(--bg)]">
              <Icon name="plus" size={15} stroke={2.5} />
            </button>
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text)]">Diet</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Diet">
          {([["any", "Anything"], ["veg", "Veg only"], ["nonveg", "Non-veg"], ["egg", "Egg"]] as const).map(([id, label]) => (
            <Chip key={id} active={diet === id} tone={id === "nonveg" ? "tomato" : "mustard"} onClick={() => setDiet(id)}>
              {label}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text)]">Food preferences</p>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Chip key={c.id} active={foods.includes(c.id)} tone="orange" onClick={() => toggle(foods, setFoods, c.id)}>
              {c.short}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text)]">Activity preferences</p>
        <div className="flex flex-wrap gap-2">
          {ACTIVITY_PREFS.map((a) => (
            <Chip key={a.id} active={acts.includes(a.id)} tone="crimson" onClick={() => toggle(acts, setActs, a.id)}>
              {a.label}
            </Chip>
          ))}
        </div>
      </div>

      {status.kind === "error" && (
        <p role="alert" className="rounded-xl border border-[#D94332]/40 bg-[var(--primary)]/10 p-3 text-sm font-semibold text-[var(--primary)]">
          {status.message}
        </p>
      )}
      {status.kind === "info" && (
        <p role="status" className="flex gap-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--bg)] p-3 text-sm text-[var(--text)]">
          <Icon name="info" size={17} className="mt-0.5 shrink-0 text-[var(--orange)]" /> {status.message}
        </p>
      )}

      <div className="space-y-2.5">
        <Button type="button" tone="crimson" size="lg" block icon="sparkle" onClick={askAgent} disabled={status.kind === "loading"}>
          {status.kind === "loading" ? "Asking the agent…" : "Ask Day Plan Agent"}
        </Button>
        <p className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className={`size-2 rounded-full ${aiConnected ? "bg-[var(--gold)]" : "bg-[#F28C28]"}`} />
          {aiConnected ? "Agent backend connected" : "Agent backend not connected yet"}
        </p>
        <Button type="submit" tone="mustard" size="lg" block icon="list">
          Build a starter draft
        </Button>
        <p className="text-xs text-[var(--text-muted)]">
          The starter draft sorts verified festival menus by your arrival window, budget and dietary preferences.
        </p>
      </div>
    </form>
  );
}
