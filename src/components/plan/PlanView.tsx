import { FESTIVAL_DAYS, rupee, stallById, stallNumber } from "@/data";
import { formatTime, planStore, usePlan } from "@/lib/plan";
import { Icon } from "../ui/Icon";
import { Button, EmptyState, Skeleton, Sticker } from "../ui/primitives";
import { toast } from "../ui/toast";
import { Timeline } from "./Timeline";
import { regenerateDraft } from "./DayPlanner";

export function planToText(plan = planStore.get()) {
  const day = FESTIVAL_DAYS.find((d) => d.iso === plan.date)?.label ?? plan.date;
  const lines = [`My COLOURS 2027 food plan · ${day} · Aditya University, Surampalem`, ""];
  [...plan.items]
    .sort((a, b) => a.time.localeCompare(b.time))
    .forEach((i) => {
      if (i.kind === "event") {
        lines.push(`${formatTime(i.time)} — ${i.activity} @ ${i.venue ?? "venue"} · Registration fee: ${i.eventFeeInfo ?? "not published"} · Deadline: ${i.eventRegistrationDeadline ?? "not published"}`);
        return;
      }
      const s = i.stallId ? stallById(i.stallId) : undefined;
      const price = i.costPerPerson === undefined ? "price not published" : `₹${i.costPerPerson}/person`;
      lines.push(`${formatTime(i.time)} — ${i.dishName ?? "Visit"} @ ${s?.name ?? "stall"}${s ? ` (Stall ${stallNumber(s)})` : ""} · ${price}`);
    });
  const total = plan.items.reduce((n, i) => n + (i.costPerPerson ?? 0), 0);
  lines.push("", `Estimated food total: ₹${total} per person · ₹${total * plan.groupSize} for ${plan.groupSize}`, "(Sample prices — pending verification; event fees are separate)");
  return lines.join("\n");
}

export function PlanView({ loading }: { loading?: boolean }) {
  const plan = usePlan();
  const total = plan.items.reduce((n, i) => n + (i.costPerPerson ?? 0), 0);
  const hasEvents = plan.items.some((item) => item.kind === "event");
  const day = FESTIVAL_DAYS.find((d) => d.iso === plan.date);
  const over = plan.budget !== null && total > plan.budget;

  const share = async () => {
    const text = planToText(plan);
    try {
      if (navigator.share) await navigator.share({ title: "My COLOURS 2027 plan", text });
      else {
        await navigator.clipboard.writeText(text);
        toast("Plan copied to clipboard");
      }
    } catch {
      /* dismissed */
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading plan">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  if (plan.items.length === 0) {
    return (
      <EmptyState
        icon="plan"
        title="Your plan is empty"
        body="Build a starter draft with the planner, or add dishes with the + button while exploring menus."
        action={
          <Button to="/stalls?view=dishes" tone="tomato" iconRight="arrow">
            Browse dishes
          </Button>
        }
      />
    );
  }

  return (
    <div>
      <div className="mb-5 rounded-3xl bg-[var(--primary)] p-5 text-white shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Sticker tone="mustard">{day?.label ?? plan.date}</Sticker>
          <Sticker tone="ghost">{formatTime(plan.arrive)} – {formatTime(plan.depart)}</Sticker>
          {plan.source === "draft" && <Sticker tone="orange">Starter draft</Sticker>}
          {plan.source === "agent" && <Sticker tone="tomato">Day Plan Agent</Sticker>}
          {plan.savedAt && (
            <Sticker tone="cream">
              <Icon name="check" size={11} stroke={2.8} /> Saved
            </Sticker>
          )}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
          <Summary label="Stops" value={String(plan.items.length)} />
          <Summary label="Per person" value={rupee(total)} warn={over} />
          <Summary label={`For ${plan.groupSize}`} value={rupee(total * plan.groupSize)} />
        </div>
        {over && plan.budget !== null && (
          <p role="status" className="mt-3 rounded-xl bg-[var(--primary)] px-3 py-2 text-xs font-bold text-white">
            Over your {rupee(plan.budget)} budget by {rupee(total - plan.budget)} per person.
          </p>
        )}
        {hasEvents && (
          <p className="mt-3 text-xs text-[#FFF6DE]/80">Registration fees, when published, are separate from the food total.</p>
        )}
        <p className="mt-3 text-xs text-[#FFF6DE]/75">Costs use current stall prices. Durations reflect planned tasting stops.</p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        <Button tone="tomato" size="sm" icon="save" onClick={() => { planStore.save(); toast("Plan saved on this device"); }}>
          Save
        </Button>
        <Button tone="white" size="sm" icon="share" onClick={share}>
          Share
        </Button>
        <Button
          tone="white"
          size="sm"
          icon="refresh"
          onClick={() => {
            if (!regenerateDraft()) {
              toast("Use the planner to generate a plan first");
              document.getElementById("planner")?.scrollIntoView({ behavior: "smooth" });
            }
          }}
        >
          Regenerate
        </Button>
        <Button tone="white" size="sm" icon="trash" onClick={() => planStore.clear()}>
          Clear
        </Button>
      </div>

      <Timeline items={plan.items} groupSize={plan.groupSize} />
    </div>
  );
}

function Summary({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl bg-[var(--primary)] px-2 py-3">
      <p className="text-[0.62rem] font-bold uppercase tracking-wider text-[#FFF6DE]/80">{label}</p>
      <p className={`mt-1 font-display text-2xl ${warn ? "text-[var(--orange)]" : "text-[var(--gold)]"}`}>{value}</p>
    </div>
  );
}
