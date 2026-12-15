import { Icon, type IconName } from "@/components/ui/Icon";
import { Button, PageHeader } from "@/components/ui/primitives";

interface Module {
  icon: IconName;
  title: string;
  body: string;
}

function DashboardShell({
  eyebrow,
  title,
  modules,
  role,
}: {
  eyebrow: string;
  title: React.ReactNode;
  modules: Module[];
  role: string;
}) {
  return (
    <div className="min-h-screen bg-[#FFF6DE] text-[#241A16]">
      <PageHeader eyebrow={eyebrow} title={title}>
        {role}
      </PageHeader>
      <section className="wrap py-10 sm:py-14">
        <div className="mb-8 flex flex-col gap-4 rounded-3xl bg-[#641919] p-6 text-white shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#F5B82E] text-[#241A16]">
              <Icon name="shield" size={24} />
            </span>
            <div>
              <h2 className="font-display text-2xl uppercase">Protected Admin Controls</h2>
              <p className="mt-1 max-w-xl text-sm text-[#FFF6DE]/80">
                Admin authentication and manager provisioning run through Supabase Auth RBAC on the shared backend.
              </p>
            </div>
          </div>
          <Button to="/stalls" tone="mustard" className="shrink-0" iconRight="arrow">
            Back to Festival
          </Button>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((m) => (
            <li key={m.title} className="card-fest p-5">
              <span className="mb-4 grid size-11 place-items-center rounded-xl bg-[#D94332]/12 text-[#D94332]">
                <Icon name={m.icon} size={20} />
              </span>
              <h3 className="font-display text-lg uppercase leading-snug">{m.title}</h3>
              <p className="mt-1.5 text-sm text-[#78665A]">{m.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function VendorDashboard() {
  return <AdminDashboard />;
}

export function AdminDashboard() {
  return (
    <DashboardShell
      eyebrow="Admin Portal"
      title={
        <>
          FESTIVAL <span className="text-[#F5B82E]">CONTROL</span>
        </>
      }
      role="For Aditya University organisers: provision manager accounts, assign up to 10 stalls per manager, and approve offers."
      modules={[
        { icon: "users", title: "Manager Accounts", body: "Create, activate and suspend manager accounts via Supabase Auth." },
        { icon: "map", title: "Stall Assignments", body: "Assign official ground slots and up to 10 stalls per manager." },
        { icon: "tag", title: "Offer Approvals", body: "Review and publish manager-submitted combos and specials." },
        { icon: "check", title: "Data Verification", body: "Verify stall profiles, prices and coordinates for live release." },
      ]}
    />
  );
}
