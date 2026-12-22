import { useState } from "react";
import { DayPlanner } from "@/components/plan/DayPlanner";
import { PlanView } from "@/components/plan/PlanView";
import { Icon } from "@/components/ui/Icon";
import { PageHeader, SampleNotice } from "@/components/ui/primitives";
import { usePlan } from "@/lib/plan";

export default function PlanPage() {
  const plan = usePlan();
  const [open, setOpen] = useState(plan.items.length === 0);
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow="My Plan"
        title={
          <>
            PLAN YOUR <span className="text-[var(--gold)]">FOOD CRAWL</span>
          </>
        }
      >
        Pick a day, set a budget and build a tasting itinerary across stalls and performances. Saved on your device.
      </PageHeader>
      <div className="wrap grid gap-8 py-8 sm:py-12 lg:grid-cols-[26rem_1fr]">
        <div id="planner" className="lg:sticky lg:top-24 lg:self-start">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="tap card-fest mb-3 flex min-h-12 w-full items-center justify-between px-4 font-display text-base uppercase lg:hidden"
          >
            Plan settings
            <Icon name="plus" size={18} className={open ? "rotate-45 transition-transform" : "transition-transform"} />
          </button>
          <div className={open ? "block" : "hidden lg:block"}>
            <DayPlanner
              onDone={() => {
                setOpen(false);
                document.getElementById("plan-result")?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          </div>
        </div>
        <div id="plan-result" className="min-w-0 scroll-mt-24">
          <PlanView />
          <SampleNotice className="mt-8" />
        </div>
      </div>
    </div>
  );
}
