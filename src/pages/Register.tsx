import { categories } from "@/data";
import { Icon } from "@/components/ui/Icon";
import { Button, PageHeader } from "@/components/ui/primitives";

const STEPS: [string, string][] = [
  ["Submit Stall Details", "Provide stall name, cuisine category, and contact information to the organising committee."],
  ["Account Provisioning", "Approved stall managers receive dedicated Manager Portal credentials from the Admin."],
  ["Stall Slot Assignment", "Organisers assign official stall numbers and positions on the interactive ground map."],
  ["Live Menu & Pricing", "Managers keep menus, food photography, availability and offers synced in real time."],
];

export default function Register() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <PageHeader
        eyebrow="Stall Information"
        title={
          <>
            KITCHENS AT <span className="text-[var(--gold)]">COLOURS ’27</span>
          </>
        }
      >
        Thousands of visitors across three days on one campus ground. Stall onboarding and manager accounts are provisioned directly by the festival Admin.
      </PageHeader>

      <section className="wrap py-10 sm:py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, b], i) => (
            <div key={t} className="card-fest p-5">
              <span className="font-display text-3xl text-[var(--primary)]">{String(i + 1).padStart(2, "0")}</span>
              <h2 className="mt-2 font-display text-xl uppercase">{t}</h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">{b}</p>
            </div>
          ))}
        </div>

        <div className="card-fest mt-8 p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="eyebrow text-[var(--primary)]">Available Cuisine Categories</p>
              <p className="mt-2 text-sm text-[var(--text-muted)]">{categories.map((c) => c.name).join(" · ")}</p>
            </div>
            <Button to="/stalls" tone="tomato" icon="store" className="shrink-0">
              Browse Current Stalls
            </Button>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Icon name="info" size={14} className="text-[var(--orange)]" />
            Assigned stall managers manage menus, prices and offers from the dedicated Manager Portal.
          </p>
        </div>
      </section>
    </div>
  );
}
