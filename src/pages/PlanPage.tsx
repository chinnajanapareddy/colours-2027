import { SparkleIcon, TrashIcon, WarningIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BackendGapNotice, EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { findTimeConflict, useApp } from "@/lib/appContext";
import { Link } from "@/lib/router";
import { generateDayPlan } from "@/services/api/ai";
import { createItinerary, deleteItinerary, getItineraries } from "@/services/api/plans";
import type { SavedItineraryRecord } from "@/services/api/types";

export default function PlanPage() {
  const { user, draftItems, removeDraftItem, clearDraftItems, showToast } = useApp();
  const [savedPlans, setSavedPlans] = useState<SavedItineraryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("My COLOURS 2027 Plan");
  const [date, setDate] = useState("2027-01-07");
  const [arrive, setArrive] = useState("10:00");
  const [depart, setDepart] = useState("20:00");
  const [budgetPerPerson, setBudgetPerPerson] = useState<string>("500");
  const [groupSize, setGroupSize] = useState(1);
  const [diet, setDiet] = useState<"any" | "veg" | "nonveg">("any");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const loadSaved = async () => {
    if (!user) {
      setSavedPlans([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getItineraries();
      setSavedPlans(res.itineraries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load saved itineraries.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSaved();
  }, [user]);

  const byDate = useMemo(() => {
    const groups = new Map<string, typeof draftItems>();
    for (const item of draftItems) {
      const list = groups.get(item.date) ?? [];
      list.push(item);
      groups.set(item.date, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [draftItems]);

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Sign in to save your plan to PostgreSQL");
      return;
    }
    setSaving(true);
    try {
      await createItinerary({
        title,
        date,
        arrive,
        depart,
        budgetPerPerson: budgetPerPerson ? Number(budgetPerPerson) : null,
        groupSize,
        items: draftItems as unknown as Array<Record<string, unknown>>,
        source: "manual",
      });
      showToast("Plan saved to backend");
      await loadSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save plan");
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAiPlan = async () => {
    setAiBusy(true);
    setAiNotice(null);
    try {
      const reply = await generateDayPlan({
        date,
        arrive,
        depart,
        budgetPerPerson: budgetPerPerson ? Number(budgetPerPerson) : null,
        groupSize,
        diet,
        foodPreferences: [],
        activityPreferences: [],
      });
      if (!reply.items.length) {
        const msg = reply.summary || "No confirmed stalls or menu items are available yet for an AI Day Plan.";
        setAiNotice(msg);
        showToast(msg);
        return;
      }
      showToast(`AI Day Plan generated (${reply.items.length} stops)`);
      if (user) {
        await createItinerary({
          title: `AI Plan · ${date}`,
          date,
          arrive,
          depart,
          budgetPerPerson: budgetPerPerson ? Number(budgetPerPerson) : null,
          groupSize,
          items: reply.items as unknown as Array<Record<string, unknown>>,
          source: "agent",
        });
        await loadSaved();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI Day Plan failed";
      setAiNotice(msg);
      showToast(msg);
    } finally {
      setAiBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteItinerary(id);
      setSavedPlans((prev) => prev.filter((p) => p.id !== id));
      showToast("Deleted saved itinerary");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete itinerary");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <header className="border-b border-line pb-6">
        <p className="text-xs font-bold uppercase tracking-widest text-art">Itinerary &amp; Conflict Checker</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">My Plan</h1>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Draft Schedule ({draftItems.length})</h2>
            {draftItems.length > 0 && (
              <button type="button" onClick={clearDraftItems} className="text-sm font-semibold text-music underline">
                Clear draft
              </button>
            )}
          </div>

          {draftItems.length === 0 ? (
            <EmptyBlock
              title="Your draft plan is empty"
              body="Add events from /events or dishes from /food to build a date-wise schedule."
              action={<Link to="/events" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-4 text-sm font-semibold text-white">Browse Events</Link>}
            />
          ) : (
            <div className="space-y-6">
              {byDate.map(([d, items]) => (
                <div key={d} className="rounded-[4px] border border-line bg-white p-5">
                  <h3 className="font-semibold text-ink">{d}</h3>
                  <ul className="mt-3 divide-y divide-line">
                    {items.map((item) => {
                      const others = items.filter((o) => o.id !== item.id);
                      const conflict = findTimeConflict(others, item);
                      return (
                        <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                          <div>
                            <p className="text-xs font-bold uppercase text-mute">
                              {item.startTime}–{item.endTime} · {item.kind}
                            </p>
                            <p className="font-semibold">{item.title}</p>
                            {item.venue && <p className="text-xs text-mute">{item.venue}</p>}
                            {conflict && (
                              <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-fiesta">
                                <WarningIcon size={14} weight="bold" /> Overlaps with {conflict.title} ({conflict.startTime}–{conflict.endTime})
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDraftItem(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="grid size-10 place-items-center rounded-[3px] border border-line text-mute hover:border-music hover:text-music"
                          >
                            <TrashIcon size={16} weight="bold" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <BackendGapNotice
            title="Conflict Detection"
            body="Time-overlap validation runs client-side before saving; the backend /api/user/itineraries endpoint validates field schemas and ownership without server-side overlap checks."
          />
        </section>

        <aside className="space-y-6">
          <form onSubmit={handleSavePlan} className="space-y-4 rounded-[4px] border border-line bg-white p-5">
            <h2 className="text-xl font-semibold">Save or Generate Plan</h2>
            <label className="block text-sm">
              <span className="font-semibold">Plan title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-semibold">Date</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Diet</span>
                <select value={diet} onChange={(e) => setDiet(e.target.value as "any" | "veg" | "nonveg")} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3">
                  <option value="any">Any</option>
                  <option value="veg">Veg</option>
                  <option value="nonveg">Non-veg</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-semibold">Arrive</span>
                <input type="time" value={arrive} onChange={(e) => setArrive(e.target.value)} required className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Depart</span>
                <input type="time" value={depart} onChange={(e) => setDepart(e.target.value)} required className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-semibold">Budget / person (₹)</span>
                <input type="number" min="0" value={budgetPerPerson} onChange={(e) => setBudgetPerPerson(e.target.value)} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
              </label>
              <label className="block text-sm">
                <span className="font-semibold">Group size</span>
                <input type="number" min="1" max="50" value={groupSize} onChange={(e) => setGroupSize(Number(e.target.value))} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
              </label>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="submit"
                disabled={saving || !user}
                className="h-11 rounded-[3px] bg-ink font-semibold text-white hover:bg-soot disabled:opacity-45"
              >
                {user ? (saving ? "Saving…" : "Save to My Account") : "Sign in to Save Plan"}
              </button>
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleGenerateAiPlan}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[3px] border border-ink/25 font-semibold text-ink hover:border-ink disabled:opacity-45"
              >
                <SparkleIcon size={16} weight="bold" /> {aiBusy ? "Generating AI Plan…" : "Generate AI Day Plan"}
              </button>
              {aiNotice && (
                <p className="rounded-[3px] border border-line bg-mist px-3 py-2 text-xs text-ink" role="status">
                  {aiNotice}
                </p>
              )}
            </div>
          </form>

          {user && (
            <section className="rounded-[4px] border border-line bg-white p-5">
              <h2 className="text-xl font-semibold">Saved Backend Itineraries</h2>
              {loading && <LoadingBlock label="Loading saved itineraries…" rows={1} />}
              {error && <ErrorBlock message={error} onRetry={loadSaved} />}
              {!loading && !error && savedPlans.length === 0 && (
                <p className="mt-2 text-sm text-mute">No itineraries saved in PostgreSQL yet.</p>
              )}
              <ul className="mt-3 divide-y divide-line">
                {savedPlans.map((plan) => (
                  <li key={plan.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-semibold">{plan.title}</p>
                      <p className="text-xs text-mute">{plan.date} · {plan.arrive}–{plan.depart} · {plan.items.length} stops</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(plan.id)}
                      className="text-xs font-semibold text-music underline"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
