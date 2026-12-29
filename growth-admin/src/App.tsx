import {
  ArrowsClockwiseIcon,
  ChartBarIcon,
  DownloadSimpleIcon,
  FilePdfIcon,
  HouseIcon,
  LinkIcon,
  MegaphoneIcon,
  PlusIcon,
  QrCodeIcon,
  SignOutIcon,
  StorefrontIcon,
  TrashIcon,
  UsersThreeIcon,
  XIcon,
} from "@phosphor-icons/react";
import QRCode from "qrcode";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { LoginScreen } from "./components/Login";
import {
  growthApi,
  type AmbassadorItem,
  type CampaignChannel,
  type CampaignItem,
  type CrmLead,
  type CrmStatus,
  type GrowthOverviewResponse,
} from "./lib/api";
import {
  clearSession,
  getAccessToken,
  SESSION_ENDED_EVENT,
  signOut as endOnServer,
  type AdminProfile,
} from "./lib/session";

type Tab = "overview" | "campaigns" | "ambassadors" | "analytics" | "crm" | "reports";

const TABS: Array<{ id: Tab; label: string; Icon: typeof HouseIcon }> = [
  { id: "overview", label: "Overview", Icon: HouseIcon },
  { id: "campaigns", label: "Campaigns", Icon: MegaphoneIcon },
  { id: "ambassadors", label: "Ambassadors", Icon: UsersThreeIcon },
  { id: "analytics", label: "Analytics", Icon: ChartBarIcon },
  { id: "crm", label: "Stall CRM", Icon: StorefrontIcon },
  { id: "reports", label: "Reports", Icon: DownloadSimpleIcon },
];

const CRM_STATUSES: CrmStatus[] = [
  "Potential Lead",
  "Not Contacted",
  "Contacted",
  "Interested",
  "Negotiating",
  "Registered",
  "Rejected",
];

export function App() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onEnded = (e: Event) => {
      setProfile(null);
      setNotice((e as CustomEvent<string>).detail);
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    void (async () => {
      try {
        if (!getAccessToken()) return;
        const me = await growthApi.me();
        if (me.profile.role === "admin" && me.profile.status === "active" && me.user.otpAuthenticated) {
          setProfile(me.profile);
        } else {
          clearSession();
        }
      } catch (err) {
        setNotice(err instanceof Error ? err.message : "Could not verify admin session.");
      } finally {
        setLoading(false);
      }
    })();
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, []);

  const signOut = async () => {
    await endOnServer();
    setProfile(null);
  };

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <p className="rounded-xl border border-[#e5e7eb] px-6 py-4 text-sm font-bold">
          Opening Growth Command Center…
        </p>
      </div>
    );
  }

  if (!profile) {
    return <LoginScreen notice={notice} onSignedIn={(p) => { setNotice(null); setProfile(p); }} />;
  }

  return <DashboardShell profile={profile} onSignOut={signOut} />;
}

function DashboardShell({ profile, onSignOut }: { profile: AdminProfile; onSignOut: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [overview, setOverview] = useState<GrowthOverviewResponse | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [ambassadors, setAmbassadors] = useState<AmbassadorItem[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [busy, setBusy] = useState(false);
  const [liveSync, setLiveSync] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [chartMetric, setChartMetric] = useState<"uniqueVisitors" | "pageViews">("pageViews");
  const [toast, setToast] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<{ title: string; url: string; dataUrl: string } | null>(null);

  // Forms
  const [campName, setCampName] = useState("");
  const [campChannel, setCampChannel] = useState<CampaignChannel>("whatsapp");
  const [campCode, setCampCode] = useState("");
  const [campTarget, setCampTarget] = useState("/");

  const [ambName, setAmbName] = useState("");
  const [ambDept, setAmbDept] = useState("");
  const [ambYear, setAmbYear] = useState("");
  const [ambMobile, setAmbMobile] = useState("");
  const [ambCode, setAmbCode] = useState("");

  const [crmStatusFilter, setCrmStatusFilter] = useState("all");
  const [crmSearch, setCrmSearch] = useState("");
  const [leadStall, setLeadStall] = useState("");
  const [leadContact, setLeadContact] = useState("");
  const [leadMobile, setLeadMobile] = useState("");
  const [leadCat, setLeadCat] = useState("Food & Beverages");
  const [leadStatus, setLeadStatus] = useState<CrmStatus>("Potential Lead");
  const [leadInterest, setLeadInterest] = useState<CrmLead["interestLevel"]>("Medium");
  const [leadFollowUp, setLeadFollowUp] = useState("");
  const [leadNotes, setLeadNotes] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const loadAll = useCallback(async () => {
    setBusy(true);
    try {
      const [ov, ca, am, cr] = await Promise.all([
        growthApi.overview(),
        growthApi.campaigns(),
        growthApi.ambassadors(),
        growthApi.crm(crmStatusFilter, crmSearch),
      ]);
      setOverview(ov);
      setCampaigns(ca.campaigns);
      setAmbassadors(am.ambassadors);
      setLeads(cr.leads);
      setLastUpdated(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load growth metrics.");
    } finally {
      setBusy(false);
    }
  }, [crmSearch, crmStatusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!liveSync) return;
    const id = window.setInterval(() => {
      void loadAll();
    }, 10_000);
    return () => window.clearInterval(id);
  }, [liveSync, loadAll]);

  const openQr = async (title: string, code: string) => {
    const url = `${window.location.origin}/api/growth/r/${encodeURIComponent(code)}`;
    const dataUrl = await QRCode.toDataURL(url, { width: 280, margin: 2 });
    setQrModal({ title, url, dataUrl });
  };

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await growthApi.createCampaign({
        name: campName.trim(),
        channel: campChannel,
        code: campCode.trim() || undefined,
        targetPath: campTarget.trim() || "/",
      });
      setCampName("");
      setCampCode("");
      notify("Campaign created.");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create campaign.");
    }
  };

  const handleCreateAmbassador = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await growthApi.createAmbassador({
        fullName: ambName.trim(),
        department: ambDept.trim(),
        yearLabel: ambYear.trim(),
        mobile: ambMobile.trim(),
        referralCode: ambCode.trim() || undefined,
      });
      setAmbName("");
      setAmbDept("");
      setAmbYear("");
      setAmbMobile("");
      setAmbCode("");
      notify("Ambassador added.");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add ambassador.");
    }
  };

  const handleCreateLead = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await growthApi.createLead({
        stallName: leadStall.trim(),
        contactPerson: leadContact.trim(),
        mobile: leadMobile.trim(),
        businessCategory: leadCat.trim() || "Food & Beverages",
        contactStatus: leadStatus,
        interestLevel: leadInterest,
        followUpDate: leadFollowUp || null,
        notes: leadNotes.trim(),
      });
      setLeadStall("");
      setLeadContact("");
      setLeadMobile("");
      setLeadNotes("");
      setLeadFollowUp("");
      notify("Stall lead saved to private CRM.");
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save CRM lead.");
    }
  };

  const downloadCsv = async () => {
    const token = getAccessToken();
    if (!token) return;
    const res = await fetch("/api/admin/growth/report.csv", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `colours27-growth-report-${overview?.todayIst || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ov = overview?.overview;
  const maxGrowth = Math.max(
    1,
    ...(overview?.growthSeries.map((d) => (chartMetric === "pageViews" ? d.pageViews : d.uniqueVisitors)) ?? [1]),
  );

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-[#101114] lg:pl-64">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#e5e7eb] bg-white p-5 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 grid-cols-7 overflow-hidden rounded-[5px]" aria-hidden="true">
            <span className="bg-[#c22770]" />
            <span className="bg-[#f9b503]" />
            <span className="bg-[#1848c6]" />
            <span className="bg-[#d7281e]" />
            <span className="bg-[#0e8d3b]" />
            <span className="bg-[#7030a0]" />
            <span className="bg-[#f26419]" />
          </span>
          <div>
            <p className="text-sm font-black leading-none">COLOURS ’27</p>
            <p className="mt-0.5 text-[10px] font-bold tracking-wider text-[#5a5e69] uppercase">Growth Command</p>
          </div>
        </div>

        <nav className="mt-6 flex-1 space-y-1">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                tab === id ? "bg-[#101114] text-white" : "text-[#5a5e69] hover:bg-[#f3f4f6] hover:text-[#101114]"
              }`}
            >
              <Icon size={18} weight={tab === id ? "fill" : "regular"} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-[#e5e7eb] pt-4">
          <p className="truncate text-xs font-bold text-[#101114]">{profile.full_name || profile.email}</p>
          <p className="text-[11px] text-[#5a5e69]">Admin · TOTP Verified</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={busy}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-[#dcdfe5] text-xs font-bold hover:border-[#101114]"
            >
              <ArrowsClockwiseIcon size={14} className={busy ? "animate-spin" : ""} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Sign out"
              className="grid size-9 place-items-center rounded-lg border border-[#dcdfe5] hover:border-[#101114]"
            >
              <SignOutIcon size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Topbar */}
      <header className="sticky top-0 z-20 border-b border-[#e5e7eb] bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between">
          <p className="text-sm font-black">COLOURS ’27 · Growth Command</p>
          <button type="button" onClick={() => void onSignOut()} className="text-xs font-bold underline">
            Sign out
          </button>
        </div>
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                tab === id ? "bg-[#101114] text-white" : "bg-[#f3f4f6] text-[#5a5e69]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
        {toast && (
          <div className="no-print fixed bottom-5 right-5 z-50 rounded-xl bg-[#101114] px-4 py-3 text-xs font-bold text-white shadow-lg">
            {toast}
          </div>
        )}

        {/* 1. OVERVIEW */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-3xl font-black tracking-tight">Audience Growth Overview</h1>
                <p className="text-sm text-[#5a5e69]">
                  Live verified metrics from PostgreSQL ({overview?.todayIst ?? "IST"})
                  {lastUpdated ? ` · Updated ${lastUpdated}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLiveSync((v) => !v)}
                className={`inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-bold ${
                  liveSync ? "border-[#0e8d3b] bg-[#0e8d3b]/10 text-[#0e8d3b]" : "border-[#dcdfe5] bg-white text-[#5a5e69]"
                }`}
              >
                <span className={`size-2 rounded-full ${liveSync ? "bg-[#0e8d3b] animate-pulse" : "bg-[#9ca3af]"}`} />
                <span>{liveSync ? "Live Sync (10s)" : "Live Sync Paused"}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {[
                { label: "Total Page Views", val: ov?.totalPageViews ?? 0, color: "#f26419" },
                { label: "Unique Visitors", val: ov?.totalUniqueVisitors ?? 0, color: "#1848c6" },
                { label: "Daily Active Users", val: ov?.dailyActiveUsers ?? 0, color: "#f9b503" },
                { label: "Registered Users", val: ov?.registeredUsers ?? 0, color: "#0e8d3b" },
                { label: "New Reg. Today", val: ov?.newRegistrationsToday ?? 0, color: "#c22770" },
                { label: "Returning Visitors", val: ov?.returningVisitors ?? 0, color: "#7030a0" },
              ].map((m) => (
                <div key={m.label} className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
                  <div className="h-1 w-8 rounded-full" style={{ backgroundColor: m.color }} />
                  <p className="mt-3 text-xs font-bold text-[#5a5e69] uppercase">{m.label}</p>
                  <p className="mt-1 text-3xl font-black tabular-nums">{m.val.toLocaleString("en-IN")}</p>
                </div>
              ))}
            </div>

            {/* Audience Growth Chart */}
            <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black">
                  Audience Growth Chart ({chartMetric === "pageViews" ? "Daily Page Views" : "Daily Unique Visitors"})
                </h2>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChartMetric("pageViews")}
                    className={`rounded-full px-3 py-1 text-xs font-bold ${chartMetric === "pageViews" ? "bg-[#101114] text-white" : "bg-[#f3f4f6] text-[#5a5e69]"}`}
                  >
                    Page Views
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric("uniqueVisitors")}
                    className={`rounded-full px-3 py-1 text-xs font-bold ${chartMetric === "uniqueVisitors" ? "bg-[#101114] text-white" : "bg-[#f3f4f6] text-[#5a5e69]"}`}
                  >
                    Unique Visitors
                  </button>
                </div>
              </div>
              {!overview?.growthSeries.length ? (
                <p className="py-8 text-center text-sm text-[#5a5e69]">No analytics events recorded yet.</p>
              ) : (
                <div className="mt-4 flex h-48 items-end gap-2 overflow-x-auto pb-2">
                  {overview.growthSeries.map((d) => {
                    const value = chartMetric === "pageViews" ? d.pageViews : d.uniqueVisitors;
                    const pct = Math.max(8, Math.round((value / maxGrowth) * 100));
                    return (
                      <div key={d.date} className="flex min-w-[36px] flex-1 flex-col items-center gap-1">
                        <span className="text-[10px] font-bold text-[#101114]">{value}</span>
                        <div
                          className="w-full rounded-t-md"
                          style={{ height: `${pct}%`, backgroundColor: chartMetric === "pageViews" ? "#f26419" : "#1848c6" }}
                          title={`${d.date}: ${d.pageViews} page views, ${d.uniqueVisitors} unique visitors`}
                        />
                        <span className="text-[9px] text-[#5a5e69]">{d.date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 2. CAMPAIGNS */}
        {tab === "campaigns" && (
          <div className="space-y-6">
            <h1 className="text-3xl font-black tracking-tight">Campaign Tracking</h1>

            <form onSubmit={handleCreateCampaign} className="grid gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:grid-cols-4">
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" required placeholder="Campaign name (e.g. Hostel WhatsApp Blast)" value={campName} onChange={(e) => setCampName(e.target.value)} />
              <select className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" value={campChannel} onChange={(e) => setCampChannel(e.target.value as CampaignChannel)}>
                <option value="whatsapp">WhatsApp</option>
                <option value="instagram">Instagram</option>
                <option value="qr_code">QR Code</option>
                <option value="college_group">College Group</option>
                <option value="direct_referral">Direct Referral</option>
              </select>
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm font-mono uppercase" placeholder="Code (optional, e.g. WA-HOSTEL)" value={campCode} onChange={(e) => setCampCode(e.target.value)} />
              <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#101114] px-5 text-xs font-extrabold text-white uppercase">
                <PlusIcon size={15} weight="bold" /> Create Campaign
              </button>
              <input className="h-10 rounded-xl border border-[#dcdfe5] px-3 text-xs sm:col-span-4" placeholder="Target path (default /)" value={campTarget} onChange={(e) => setCampTarget(e.target.value)} />
            </form>

            <div className="overflow-x-auto rounded-2xl border border-[#e5e7eb] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e5e7eb] bg-[#f8f9fb] text-xs font-bold uppercase text-[#5a5e69]">
                  <tr>
                    <th className="p-3.5">Campaign</th>
                    <th className="p-3.5">Channel</th>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Clicks</th>
                    <th className="p-3.5">Conv.</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3.5 font-bold">{c.name}</td>
                      <td className="p-3.5 capitalize">{c.channel.replace("_", " ")}</td>
                      <td className="p-3.5 font-mono text-xs font-bold">{c.code}</td>
                      <td className="p-3.5 font-bold">{c.clicksCount}</td>
                      <td className="p-3.5">{c.conversionRate}%</td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => void growthApi.updateCampaign(c.id, { status: c.status === "active" ? "paused" : "active" }).then(loadAll)}
                            className="inline-flex h-8 items-center rounded-lg border border-[#dcdfe5] px-2.5 text-xs font-bold capitalize"
                          >
                            {c.status}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(`${window.location.origin}/api/growth/r/${c.code}`);
                              notify("Tracking link copied!");
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dcdfe5] px-2.5 text-xs font-bold"
                          >
                            <LinkIcon size={13} /> Link
                          </button>
                          <button
                            type="button"
                            onClick={() => void openQr(c.name, c.code)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dcdfe5] px-2.5 text-xs font-bold"
                          >
                            <QrCodeIcon size={13} /> QR
                          </button>
                          <button
                            type="button"
                            onClick={() => void growthApi.deleteCampaign(c.id).then(loadAll)}
                            aria-label="Delete campaign"
                            className="grid size-8 place-items-center rounded-lg border border-[#dcdfe5] text-[#d7281e]"
                          >
                            <TrashIcon size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!campaigns.length && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#5a5e69]">No campaigns created yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. AMBASSADORS */}
        {tab === "ambassadors" && (
          <div className="space-y-6">
            <h1 className="text-3xl font-black tracking-tight">Campus Ambassadors &amp; Leaderboard</h1>
            <form onSubmit={handleCreateAmbassador} className="grid gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:grid-cols-5">
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" required placeholder="Full name" value={ambName} onChange={(e) => setAmbName(e.target.value)} />
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" placeholder="Department (CSE, ECE…)" value={ambDept} onChange={(e) => setAmbDept(e.target.value)} />
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" placeholder="Year (3rd Year)" value={ambYear} onChange={(e) => setAmbYear(e.target.value)} />
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm font-mono uppercase" placeholder="Code (optional)" value={ambCode} onChange={(e) => setAmbCode(e.target.value)} />
              <button type="submit" className="h-11 rounded-full bg-[#101114] text-xs font-extrabold text-white uppercase">
                + Add Ambassador
              </button>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-[#e5e7eb] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#e5e7eb] bg-[#f8f9fb] text-xs font-bold uppercase text-[#5a5e69]">
                  <tr>
                    <th className="p-3.5">Rank</th>
                    <th className="p-3.5">Ambassador</th>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Link Clicks</th>
                    <th className="p-3.5">Verified Regs</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {ambassadors.map((a) => (
                    <tr key={a.id}>
                      <td className="p-3.5 font-black">#{a.rank}</td>
                      <td className="p-3.5">
                        <p className="font-bold">{a.fullName}</p>
                        <p className="text-xs text-[#5a5e69]">{[a.department, a.yearLabel].filter(Boolean).join(" · ") || "Student Ambassador"}</p>
                      </td>
                      <td className="p-3.5 font-mono text-xs font-bold">{a.referralCode}</td>
                      <td className="p-3.5">{a.clicksCount}</td>
                      <td className="p-3.5">
                        <input
                          key={`${a.id}-${a.verifiedRegistrations}`}
                          type="number"
                          min={0}
                          className="h-8 w-20 rounded-lg border border-[#dcdfe5] px-2 text-xs font-bold"
                          defaultValue={a.verifiedRegistrations}
                          onBlur={(e) => void growthApi.updateAmbassador(a.id, { verifiedRegistrations: Number(e.target.value) || 0 }).then(loadAll)}
                        />
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex gap-2">
                          <button type="button" onClick={() => void openQr(a.fullName, a.referralCode)} className="h-8 rounded-lg border border-[#dcdfe5] px-2.5 text-xs font-bold">
                            QR
                          </button>
                          <button type="button" onClick={() => void growthApi.deleteAmbassador(a.id).then(loadAll)} className="grid size-8 place-items-center rounded-lg border border-[#dcdfe5] text-[#d7281e]">
                            <TrashIcon size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!ambassadors.length && (
                    <tr><td colSpan={6} className="p-6 text-center text-[#5a5e69]">No campus ambassadors added yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. AUDIENCE ANALYTICS */}
        {tab === "analytics" && (
          <div className="space-y-6">
            <h1 className="text-3xl font-black tracking-tight">Audience Analytics</h1>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
                <p className="text-xs font-bold text-[#5a5e69] uppercase">Total Page Views</p>
                <p className="mt-1 text-3xl font-black">{ov?.totalPageViews ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
                <p className="text-xs font-bold text-[#5a5e69] uppercase">Map Visits (/map)</p>
                <p className="mt-1 text-3xl font-black">{ov?.mapVisits ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
                <p className="text-xs font-bold text-[#5a5e69] uppercase">Daily Diaries</p>
                <p className="mt-1 text-3xl font-black">{ov?.diariesParticipants ?? 0} IDs</p>
                <p className="text-xs text-[#5a5e69]">{ov?.diariesSubmissions ?? 0} posts</p>
              </div>
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
                <p className="text-xs font-bold text-[#5a5e69] uppercase">Food Story Contest</p>
                <p className="mt-1 text-3xl font-black">{ov?.contestParticipants ?? 0} IDs</p>
                <p className="text-xs text-[#5a5e69]">{ov?.contestSubmissions ?? 0} entries</p>
              </div>
            </div>

            <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5">
              <h2 className="text-lg font-black">Top Visited Pages</h2>
              <ul className="mt-3 divide-y divide-[#e5e7eb] text-sm">
                {(overview?.topPages ?? []).map((p) => (
                  <li key={p.pagePath} className="flex items-center justify-between py-2.5">
                    <span className="font-mono font-bold">{p.pagePath}</span>
                    <span className="text-[#5a5e69]">{p.views} views · {p.uniqueVisitors} unique</span>
                  </li>
                ))}
                {!(overview?.topPages.length) && <li className="py-4 text-[#5a5e69]">No page views tracked yet.</li>}
              </ul>
            </section>
          </div>
        )}

        {/* 5. PRIVATE STALL OWNER CRM */}
        {tab === "crm" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-black tracking-tight">Private Stall Owner CRM</h1>
              <p className="text-sm text-[#5a5e69]">Protected business outreach pipeline — admin eyes only.</p>
            </div>

            <form onSubmit={handleCreateLead} className="grid gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:grid-cols-4">
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" required placeholder="Stall / Business name" value={leadStall} onChange={(e) => setLeadStall(e.target.value)} />
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" required placeholder="Contact person" value={leadContact} onChange={(e) => setLeadContact(e.target.value)} />
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" required placeholder="Mobile number" value={leadMobile} onChange={(e) => setLeadMobile(e.target.value)} />
              <input className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" placeholder="Business category" value={leadCat} onChange={(e) => setLeadCat(e.target.value)} />
              <select className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" value={leadStatus} onChange={(e) => setLeadStatus(e.target.value as CrmStatus)}>
                {CRM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" value={leadInterest} onChange={(e) => setLeadInterest(e.target.value as CrmLead["interestLevel"])}>
                {["Low", "Medium", "High", "Hot"].map((l) => <option key={l} value={l}>Interest: {l}</option>)}
              </select>
              <input type="date" className="h-11 rounded-xl border border-[#dcdfe5] px-3 text-sm" value={leadFollowUp} onChange={(e) => setLeadFollowUp(e.target.value)} />
              <button type="submit" className="h-11 rounded-full bg-[#101114] text-xs font-extrabold text-white uppercase">
                + Add Stall Lead
              </button>
              <input className="h-10 rounded-xl border border-[#dcdfe5] px-3 text-xs sm:col-span-4" placeholder="Notes (pricing discussion, preferred slot, etc.)" value={leadNotes} onChange={(e) => setLeadNotes(e.target.value)} />
            </form>

            <div className="flex flex-wrap gap-3">
              <input className="h-10 flex-1 rounded-xl border border-[#dcdfe5] bg-white px-3 text-sm" placeholder="Search stall, contact or mobile…" value={crmSearch} onChange={(e) => setCrmSearch(e.target.value)} />
              <select className="h-10 rounded-xl border border-[#dcdfe5] bg-white px-3 text-sm" value={crmStatusFilter} onChange={(e) => setCrmStatusFilter(e.target.value)}>
                <option value="all">All Statuses</option>
                {CRM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="space-y-3">
              {leads.map((lead) => (
                <div key={lead.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e5e7eb] bg-white p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#101114]">
                      {lead.stallName} <span className="text-xs font-semibold text-[#5a5e69]">· {lead.businessCategory}</span>
                    </p>
                    <p className="text-sm text-[#5a5e69]">{lead.contactPerson} · {lead.mobile} · Interest: <strong>{lead.interestLevel}</strong></p>
                    {lead.notes && <p className="mt-1 text-xs text-[#5a5e69]">{lead.notes}</p>}
                    {lead.followUpDate && <p className="mt-1 text-xs font-semibold text-[#1848c6]">Follow-up: {lead.followUpDate}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="h-9 rounded-xl border border-[#dcdfe5] px-2.5 text-xs font-bold"
                      value={lead.contactStatus}
                      onChange={(e) => void growthApi.updateLead(lead.id, { contactStatus: e.target.value as CrmStatus }).then(loadAll)}
                    >
                      {CRM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <button type="button" onClick={() => void growthApi.deleteLead(lead.id).then(loadAll)} aria-label="Delete lead" className="grid size-9 place-items-center rounded-xl border border-[#dcdfe5] text-[#d7281e]">
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {!leads.length && <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 text-center text-sm text-[#5a5e69]">No CRM leads match.</div>}
            </div>
          </div>
        )}

        {/* 6. REPORT GENERATOR */}
        {tab === "reports" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-black tracking-tight">Executive Growth Reports</h1>
              <p className="text-sm text-[#5a5e69]">Export verified live metrics, campaigns, ambassadors, and CRM pipeline.</p>
            </div>

            <div className="no-print flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void downloadCsv()}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#101114] px-6 text-xs font-extrabold tracking-wider text-white uppercase"
              >
                <DownloadSimpleIcon size={17} weight="bold" /> Download CSV Report
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-[#101114] bg-white px-6 text-xs font-extrabold tracking-wider text-[#101114] uppercase"
              >
                <FilePdfIcon size={17} weight="bold" /> Print / Save as PDF
              </button>
            </div>

            <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 space-y-4">
              <h2 className="text-xl font-black">COLOURS ’27 Snapshot ({overview?.todayIst})</h2>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <p>Unique Visitors: <strong>{ov?.totalUniqueVisitors ?? 0}</strong></p>
                <p>Registered Users: <strong>{ov?.registeredUsers ?? 0}</strong></p>
                <p>Daily Active Users: <strong>{ov?.dailyActiveUsers ?? 0}</strong></p>
                <p>Daily Diaries IDs: <strong>{ov?.diariesParticipants ?? 0}</strong></p>
                <p>Contest IDs: <strong>{ov?.contestParticipants ?? 0}</strong></p>
                <p>Active Campaigns: <strong>{campaigns.length}</strong></p>
                <p>Ambassadors: <strong>{ambassadors.length}</strong></p>
                <p>CRM Leads: <strong>{leads.length}</strong></p>
                <p>Registered Stalls (CRM): <strong>{leads.filter((l) => l.contactStatus === "Registered").length}</strong></p>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs" onClick={() => setQrModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">{qrModal.title}</h3>
              <button type="button" onClick={() => setQrModal(null)} className="grid size-8 place-items-center rounded-lg border border-[#dcdfe5]">
                <XIcon size={15} />
              </button>
            </div>
            <img src={qrModal.dataUrl} alt="Campaign QR Code" className="mx-auto mt-4 rounded-xl border p-2" />
            <p className="mt-3 break-all font-mono text-[11px] text-[#5a5e69]">{qrModal.url}</p>
            <a
              href={qrModal.dataUrl}
              download={`${qrModal.title.toLowerCase().replace(/\s+/g, "-")}-qr.png`}
              className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full bg-[#101114] text-xs font-extrabold text-white uppercase"
            >
              Download QR PNG
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
