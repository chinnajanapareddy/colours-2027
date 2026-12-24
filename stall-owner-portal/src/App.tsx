import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle,
  ClipboardText,
  Crown,
  ForkKnife,
  Lock,
  MagnifyingGlass,
  Plus,
  QrCode,
  SignOut,
  Sparkle,
  Storefront,
  Tag,
  Trash,
  UploadSimple,
  UserCheck,
  XCircle,
} from "@phosphor-icons/react";
import {
  addOwnerMenuItem,
  createOnboardingApplication,
  createOwnerOffer,
  deleteOwnerMenuItem,
  deleteOwnerOffer,
  getAvailableStalls,
  getOwnerDashboard,
  getPaymentSettings,
  getPlans,
  getStoredToken,
  loginOwnerWithEmail,
  loginOwnerWithMobile,
  setStoredToken,
  submitPaymentProof,
  toggleOwnerMenuAvailability,
  trackApplication,
  uploadOwnerImage,
  type AvailableStall,
  type DraftMenuItem,
  type FoodCategory,
  type OwnerDashboardData,
  type PaymentSettings,
  type SubscriptionPlan,
  type TrackedApplicationResponse,
} from "./lib/api";

type TabId = "plans" | "register" | "track" | "dashboard";

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  submitted: { label: "Submitted", color: "bg-amber-100 text-amber-800 border-amber-200" },
  payment_pending: { label: "Payment Verification Pending", color: "bg-amber-100 text-amber-900 border-amber-300" },
  under_review: { label: "Under Review", color: "bg-orange-100 text-orange-900 border-orange-300" },
  payment_approved: { label: "Payment Approved", color: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  manager_assignment_pending: { label: "Manager Assignment Pending", color: "bg-sky-100 text-sky-900 border-sky-300" },
  approved_activated: { label: "Approved & Activated", color: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  rejected: { label: "Rejected", color: "bg-rose-100 text-rose-900 border-rose-300" },
  resubmission_required: { label: "Resubmission Required", color: "bg-rose-100 text-rose-900 border-rose-300" },
};

const PROGRESS_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "payment_pending", label: "Payment" },
  { key: "under_review", label: "Under Review" },
  { key: "payment_approved", label: "Payment Verified" },
  { key: "manager_assignment_pending", label: "Manager Assigned" },
  { key: "approved_activated", label: "Activated" },
];

function getInitialTab(): TabId {
  const path = window.location.pathname.replace(/^\/stall-owner\/?/, "").split("/")[0];
  if (path === "register" || path === "track" || path === "dashboard" || path === "plans") return path;
  return "plans";
}

async function fileToBase64(file: File): Promise<{ contentType: "image/jpeg" | "image/png" | "image/webp"; base64: string }> {
  const allowed = ["image/jpeg", "image/png", "image/webp"] as const;
  const contentType = allowed.find((t) => t === file.type);
  if (!contentType) throw new Error("Please select a JPG, PNG, or WEBP image.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
  const base64 = dataUrl.split(",")[1] || "";
  return { contentType, base64 };
}

export default function App() {
  const [tab, setTab] = useState<TabId>(getInitialTab);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [stalls, setStalls] = useState<AvailableStall[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<"starter" | "growth" | "premium">("growth");
  const [loadingBoot, setLoadingBoot] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  // Registration wizard state
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerMobile, setOwnerMobile] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [stallId, setStallId] = useState("");
  const [stallName, setStallName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [expectedMenuSize, setExpectedMenuSize] = useState(5);
  const [draftItems, setDraftItems] = useState<DraftMenuItem[]>([
    { name: "", price: 120, diet: "veg", description: "" },
  ]);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [utrNumber, setUtrNumber] = useState("");
  const [paymentFile, setPaymentFile] = useState<File | null>(null);
  const [generatedQr, setGeneratedQr] = useState<string>("");
  const [wizardBusy, setWizardBusy] = useState(false);
  const [wizardError, setWizardError] = useState<string | null>(null);

  // Tracker state
  const [trackCode, setTrackCode] = useState("");
  const [trackMobile, setTrackMobile] = useState("");
  const [tracked, setTracked] = useState<TrackedApplicationResponse | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackBusy, setTrackBusy] = useState(false);
  const [resubmitUtr, setResubmitUtr] = useState("");
  const [resubmitFile, setResubmitFile] = useState<File | null>(null);

  // Owner dashboard state
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [loginMode, setLoginMode] = useState<"mobile" | "email">("mobile");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<OwnerDashboardData | null>(null);
  const [dashError, setDashError] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("120");
  const [newItemDiet, setNewItemDiet] = useState<"veg" | "nonveg" | "egg">("veg");
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemImageFile, setNewItemImageFile] = useState<File | null>(null);
  const [newOfferTitle, setNewOfferTitle] = useState("");
  const [newOfferOriginal, setNewOfferOriginal] = useState("200");
  const [newOfferPrice, setNewOfferPrice] = useState("149");
  const [dashMessage, setDashMessage] = useState<string | null>(null);

  const navigate = (next: TabId) => {
    setTab(next);
    const target = `/stall-owner/${next}`;
    if (window.location.pathname !== target) {
      window.history.pushState({}, "", target);
    }
  };

  useEffect(() => {
    const onPop = () => setTab(getInitialTab());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pRes, sRes, availRes] = await Promise.all([
          getPlans(),
          getPaymentSettings(),
          getAvailableStalls(),
        ]);
        if (cancelled) return;
        setPlans(pRes.plans);
        setPaymentSettings(sRes.settings);
        setStalls(availRes.stalls);
        setCategories(availRes.categories);
        if (availRes.stalls[0]) setStallId(availRes.stalls[0].id);
        if (availRes.categories[0]) setCategoryId(availRes.categories[0].id);
      } catch (err) {
        if (!cancelled) setBootError(err instanceof Error ? err.message : "Failed to load portal data.");
      } finally {
        if (!cancelled) setLoadingBoot(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[1] ?? plans[0],
    [plans, selectedPlanId],
  );

  useEffect(() => {
    if (!paymentSettings || !selectedPlan) return;
    if (paymentSettings.qr_image_url) {
      setGeneratedQr(paymentSettings.qr_image_url);
      return;
    }
    const upiUri = `upi://pay?pa=${encodeURIComponent(paymentSettings.upi_id)}&pn=${encodeURIComponent(paymentSettings.upi_name)}&am=${selectedPlan.price_inr}&cu=INR&tn=${encodeURIComponent(`COLOURS27 ${selectedPlan.name}`)}`;
    QRCode.toDataURL(upiUri, { width: 240, margin: 1 })
      .then(setGeneratedQr)
      .catch(() => setGeneratedQr(""));
  }, [paymentSettings, selectedPlan]);

  const loadDashboard = async () => {
    if (!token) return;
    setDashError(null);
    try {
      const data = await getOwnerDashboard();
      setDashboard(data);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : "Could not load stall owner dashboard.");
      setDashboard(null);
    }
  };

  useEffect(() => {
    if (tab === "dashboard" && token) {
      void loadDashboard();
    }
  }, [tab, token]);

  const handleSelectPlanAndRegister = (planId: "starter" | "growth" | "premium") => {
    setSelectedPlanId(planId);
    const plan = plans.find((p) => p.id === planId);
    if (plan && expectedMenuSize > plan.max_food_items) {
      setExpectedMenuSize(plan.max_food_items);
    }
    navigate("register");
  };

  const handleCreateApplication = async () => {
    setWizardError(null);
    setWizardBusy(true);
    try {
      const validDrafts = draftItems.filter((item) => item.name.trim().length >= 2);
      const res = await createOnboardingApplication({
        ownerName,
        ownerEmail,
        ownerMobile,
        businessName,
        stallId,
        stallName,
        categoryId,
        expectedMenuSize,
        draftMenuItems: validDrafts,
        planId: selectedPlanId,
      });
      setCreatedCode(res.application.application_code);
      setStep(4);
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : "Could not create application.");
    } finally {
      setWizardBusy(false);
    }
  };

  const handleSubmitPayment = async () => {
    if (!createdCode || !paymentFile) {
      setWizardError("Please upload your UPI payment screenshot and enter the UTR number.");
      return;
    }
    setWizardError(null);
    setWizardBusy(true);
    try {
      const encoded = await fileToBase64(paymentFile);
      await submitPaymentProof(createdCode, {
        ownerMobile,
        utrNumber,
        fileName: paymentFile.name,
        contentType: encoded.contentType,
        base64: encoded.base64,
      });
      setTrackCode(createdCode);
      setTrackMobile(ownerMobile);
      setStep(5);
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : "Payment submission failed.");
    } finally {
      setWizardBusy(false);
    }
  };

  const handleTrack = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setTrackError(null);
    setTrackBusy(true);
    try {
      const data = await trackApplication(trackCode, trackMobile);
      setTracked(data);
    } catch (err) {
      setTracked(null);
      setTrackError(err instanceof Error ? err.message : "Application not found.");
    } finally {
      setTrackBusy(false);
    }
  };

  const handleResubmitPayment = async () => {
    if (!tracked || !resubmitFile) return;
    setTrackError(null);
    setTrackBusy(true);
    try {
      const encoded = await fileToBase64(resubmitFile);
      await submitPaymentProof(tracked.application.applicationCode, {
        ownerMobile: trackMobile,
        utrNumber: resubmitUtr,
        fileName: resubmitFile.name,
        contentType: encoded.contentType,
        base64: encoded.base64,
      });
      setResubmitUtr("");
      setResubmitFile(null);
      await handleTrack();
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : "Resubmission failed.");
    } finally {
      setTrackBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const res =
        loginMode === "mobile"
          ? await loginOwnerWithMobile(loginIdentifier, loginPassword)
          : await loginOwnerWithEmail(loginIdentifier, loginPassword);
      setStoredToken(res.session.accessToken);
      setToken(res.session.accessToken);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashMessage(null);
    setDashError(null);
    try {
      let imageUrl: string | null = null;
      if (newItemImageFile) {
        const encoded = await fileToBase64(newItemImageFile);
        const up = await uploadOwnerImage({
          fileName: newItemImageFile.name,
          contentType: encoded.contentType,
          base64: encoded.base64,
        });
        imageUrl = up.url;
      }
      await addOwnerMenuItem({
        name: newItemName,
        price: Number(newItemPrice),
        diet: newItemDiet,
        section: "Mains",
        description: newItemDesc,
        image: imageUrl,
      });
      setNewItemName("");
      setNewItemDesc("");
      setNewItemImageFile(null);
      setDashMessage("Food item added to your live stall menu.");
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : "Could not add food item.");
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashMessage(null);
    setDashError(null);
    try {
      await createOwnerOffer({
        title: newOfferTitle,
        type: "Combo",
        description: "Festival special offer",
        originalPrice: Number(newOfferOriginal),
        offerPrice: Number(newOfferPrice),
        validFrom: "2027-01-07",
        validTo: "2027-01-09",
      });
      setNewOfferTitle("");
      setDashMessage("Offer submitted for Admin approval.");
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : "Could not create offer.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-[#39231E]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#EBDCCB] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#861F35] text-white shadow-sm">
              <Storefront size={22} weight="fill" />
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-[0.18em] text-[#861F35] uppercase">
                Aditya University · Jan 7–9, 2027
              </p>
              <h1 className="text-lg font-extrabold tracking-tight">COLOURS &apos;27 · Stall Owner Portal</h1>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "plans", label: "Plans & Pricing" },
                { id: "register", label: "Register Stall" },
                { id: "track", label: "Track Request" },
                { id: "dashboard", label: "Owner Dashboard" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  tab === item.id
                    ? "bg-[#861F35] text-white shadow-sm"
                    : "bg-[#FFF0E2] text-[#39231E] hover:bg-[#F5E2CE]"
                }`}
              >
                {item.label}
              </button>
            ))}
            <a
              href="/"
              className="ml-1 rounded-full border border-[#EBDCCB] px-3.5 py-2 text-xs font-semibold text-[#6F6158] hover:bg-white"
            >
              Festival Site
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {bootError && (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {bootError}
          </div>
        )}

        {/* TAB 1: SUBSCRIPTION PLANS & COMPARISON */}
        {tab === "plans" && (
          <div className="space-y-10">
            <section className="rounded-3xl border border-[#EBDCCB] bg-white p-6 shadow-sm md:p-10">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#861F35]/10 px-3 py-1 text-xs font-bold tracking-wide text-[#861F35] uppercase">
                  <Sparkle size={14} weight="fill" /> Official Vendor Packages
                </span>
                <h2 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">
                  Launch Your Food Stall at COLOURS &apos;27
                </h2>
                <p className="mt-2 text-sm text-[#6F6158] md:text-base">
                  Choose an official subscription package, submit your stall &amp; menu details, complete UPI verification,
                  and go live on Aditya University&apos;s festival platform once approved.
                </p>
              </div>

              {loadingBoot ? (
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-96 animate-pulse rounded-3xl bg-[#FFF0E2]" />
                  ))}
                </div>
              ) : (
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  {plans.map((plan) => {
                    const isRecommended = plan.is_recommended;
                    const isPremium = plan.id === "premium";
                    return (
                      <div
                        key={plan.id}
                        className={`relative flex flex-col rounded-3xl border p-6 transition ${
                          isRecommended
                            ? "border-2 border-[#861F35] bg-gradient-to-b from-[#FFF9F2] to-white shadow-lg"
                            : isPremium
                              ? "border-[#D4A853] bg-gradient-to-b from-[#FFFDF7] to-white shadow-md"
                              : "border-[#EBDCCB] bg-white shadow-sm"
                        }`}
                      >
                        {plan.badge && (
                          <span
                            className={`absolute -top-3 right-5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wider uppercase shadow-sm ${
                              isRecommended ? "bg-[#861F35] text-white" : "bg-[#F5B942] text-[#39231E]"
                            }`}
                          >
                            {plan.badge}
                          </span>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold tracking-[0.18em] text-[#861F35] uppercase">
                            {plan.tagline}
                          </span>
                          {isPremium && <Crown size={20} weight="fill" className="text-[#D4A853]" />}
                        </div>

                        <h3 className="mt-2 text-2xl font-extrabold">{plan.name}</h3>
                        <p className="mt-1 text-xs text-[#6F6158]">{plan.target_audience}</p>

                        <div className="mt-5 flex items-baseline gap-1 border-b border-[#EBDCCB] pb-5">
                          <span className="text-4xl font-black text-[#861F35]">
                            ₹{plan.price_inr.toLocaleString("en-IN")}
                          </span>
                          <span className="text-xs font-semibold text-[#6F6158]">/ festival</span>
                        </div>

                        <div className="mt-4 rounded-xl bg-[#FFF0E2] px-3 py-2 text-xs font-bold text-[#39231E]">
                          Food Item Limit: Up to {plan.max_food_items} items &amp; images
                        </div>

                        <ul className="mt-4 flex-1 space-y-2.5 text-sm">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2">
                              <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
                              <span>{feat}</span>
                            </li>
                          ))}
                          {plan.unavailable_features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2 text-[#6F6158]/70 line-through">
                              <XCircle size={18} className="mt-0.5 shrink-0 text-stone-400" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>

                        <button
                          onClick={() => handleSelectPlanAndRegister(plan.id)}
                          className={`mt-6 w-full rounded-2xl py-3 text-sm font-bold transition ${
                            isRecommended
                              ? "bg-[#861F35] text-white hover:bg-[#64172F]"
                              : "border border-[#861F35] text-[#861F35] hover:bg-[#861F35] hover:text-white"
                          }`}
                        >
                          Select {plan.name}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Comparison Table */}
            <section className="overflow-hidden rounded-3xl border border-[#EBDCCB] bg-white shadow-sm">
              <div className="border-b border-[#EBDCCB] bg-[#FFF0E2]/60 px-6 py-4">
                <h3 className="text-lg font-extrabold">Package Comparison Matrix</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EBDCCB] bg-[#FFF7ED]">
                      <th className="px-6 py-3.5 font-bold">Benefit</th>
                      <th className="px-6 py-3.5 font-bold">Feature Starter (₹1,499)</th>
                      <th className="px-6 py-3.5 font-bold text-[#861F35]">Growth (₹2,999)</th>
                      <th className="px-6 py-3.5 font-bold">Premium (₹4,999)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBDCCB]">
                    {[
                      ["Food Items / Images", "Up to 3", "Up to 10", "Up to 20"],
                      ["Dedicated Stall Profile & Search", "Yes", "Yes", "Yes"],
                      ["3D Festival Map Listing", "—", "Yes", "Yes"],
                      ["Manager Portal & Live Menu Updates", "—", "Yes", "Yes"],
                      ["Promotional Banners & Home Offers", "—", "Up to 2 Banners", "Multiple Banners"],
                      ["Promotional Visitor Notifications", "—", "Yes", "Yes"],
                      ["AI-Generated Promotional Video", "—", "Yes", "Yes"],
                      ["Official COLOURS '27 Instagram Reel", "—", "—", "Yes"],
                      ["Classroom TV Ads & Outreach", "—", "—", "Yes"],
                      ["Priority / Featured Placement", "—", "—", "Yes"],
                    ].map(([label, a, b, c]) => (
                      <tr key={label} className="hover:bg-[#FFF7ED]/50">
                        <td className="px-6 py-3 font-semibold">{label}</td>
                        <td className="px-6 py-3 text-[#6F6158]">{a}</td>
                        <td className="px-6 py-3 font-semibold text-[#861F35]">{b}</td>
                        <td className="px-6 py-3 font-semibold">{c}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: 4-STEP REGISTRATION WIZARD */}
        {tab === "register" && (
          <section className="mx-auto max-w-3xl rounded-3xl border border-[#EBDCCB] bg-white p-6 shadow-sm md:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-[#EBDCCB] pb-4">
              <div>
                <h2 className="text-2xl font-extrabold">Stall Owner Onboarding</h2>
                <p className="text-xs text-[#6F6158]">
                  Complete all 4 steps. Your account activates only after payment verification &amp; manager assignment.
                </p>
              </div>
              <span className="rounded-full bg-[#FFF0E2] px-3 py-1 text-xs font-bold text-[#861F35]">
                Step {Math.min(step, 4)} of 4
              </span>
            </div>

            {wizardError && (
              <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {wizardError}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">Step 1 — Owner Information</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Owner Full Name</label>
                    <input
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g., Ramesh Kumar"
                      className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Email Address</label>
                    <input
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="owner@example.com"
                      className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Mobile Number (+91)</label>
                    <input
                      value={ownerMobile}
                      onChange={(e) => setOwnerMobile(e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Business / Brand Name</label>
                    <input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g., Royal Biryani Kitchen"
                      className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => {
                      if (!ownerName.trim() || !ownerEmail.trim() || !ownerMobile.trim() || !businessName.trim()) {
                        setWizardError("Please complete all owner information fields.");
                        return;
                      }
                      setWizardError(null);
                      setStep(2);
                    }}
                    className="rounded-2xl bg-[#861F35] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#64172F]"
                  >
                    Next: Stall Details
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">Step 2 — Stall &amp; Menu Details</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Official Stall Number</label>
                    <select
                      value={stallId}
                      onChange={(e) => setStallId(e.target.value)}
                      className="w-full rounded-xl border border-[#EBDCCB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    >
                      {stalls.map((s) => (
                        <option key={s.id} value={s.id}>
                          Stall {s.stall_number || s.map_number || s.id} — {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Display Stall Name</label>
                    <input
                      value={stallName}
                      onChange={(e) => setStallName(e.target.value)}
                      placeholder="e.g., Spice Junction"
                      className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Food Category</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-[#EBDCCB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase">Expected Menu Size</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={expectedMenuSize}
                      onChange={(e) => setExpectedMenuSize(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm outline-none focus:border-[#861F35]"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EBDCCB] bg-[#FFF7ED] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase">Initial Food Items</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftItems((prev) => [
                          ...prev,
                          { name: "", price: 100, diet: "veg", description: "" },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-[#861F35] px-3 py-1 text-xs font-bold text-white"
                    >
                      <Plus size={14} /> Add Dish
                    </button>
                  </div>
                  <div className="space-y-3">
                    {draftItems.map((item, idx) => (
                      <div key={idx} className="grid gap-2 rounded-xl bg-white p-3 md:grid-cols-12">
                        <input
                          value={item.name}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row)),
                            )
                          }
                          placeholder="Dish name"
                          className="rounded-lg border border-[#EBDCCB] px-2.5 py-1.5 text-sm md:col-span-5"
                        />
                        <input
                          type="number"
                          value={item.price}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, price: Number(e.target.value) } : row)),
                            )
                          }
                          placeholder="Price ₹"
                          className="rounded-lg border border-[#EBDCCB] px-2.5 py-1.5 text-sm md:col-span-2"
                        />
                        <select
                          value={item.diet}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, diet: e.target.value as "veg" | "nonveg" | "egg" } : row,
                              ),
                            )
                          }
                          className="rounded-lg border border-[#EBDCCB] px-2 py-1.5 text-sm md:col-span-2"
                        >
                          <option value="veg">Veg</option>
                          <option value="nonveg">Non-Veg</option>
                          <option value="egg">Egg</option>
                        </select>
                        <input
                          value={item.description}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row)),
                            )
                          }
                          placeholder="Short description"
                          className="rounded-lg border border-[#EBDCCB] px-2.5 py-1.5 text-sm md:col-span-3"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button
                    onClick={() => setStep(1)}
                    className="rounded-2xl border border-[#EBDCCB] px-5 py-2.5 text-sm font-semibold"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => {
                      if (!stallId || !stallName.trim() || !categoryId) {
                        setWizardError("Please select an official stall number, stall name, and category.");
                        return;
                      }
                      setWizardError(null);
                      setStep(3);
                    }}
                    className="rounded-2xl bg-[#861F35] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#64172F]"
                  >
                    Next: Subscription Plan
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <h3 className="text-lg font-bold">Step 3 — Select Subscription Package</h3>
                <div className="grid gap-4 md:grid-cols-3">
                  {plans.map((p) => {
                    const active = selectedPlanId === p.id;
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => setSelectedPlanId(p.id)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active ? "border-2 border-[#861F35] bg-[#FFF0E2]/70" : "border-[#EBDCCB] bg-white"
                        }`}
                      >
                        <div className="text-[11px] font-bold text-[#861F35] uppercase">{p.tagline}</div>
                        <div className="mt-1 text-lg font-extrabold">{p.name}</div>
                        <div className="mt-2 text-2xl font-black text-[#861F35]">
                          ₹{p.price_inr.toLocaleString("en-IN")}
                        </div>
                        <div className="mt-1 text-xs text-[#6F6158]">Up to {p.max_food_items} food items</div>
                      </button>
                    );
                  })}
                </div>

                {selectedPlan && (
                  <div className="rounded-2xl bg-[#FFF7ED] p-4 text-sm">
                    <div className="flex items-center justify-between font-bold">
                      <span>Total Payable Amount ({selectedPlan.name})</span>
                      <span className="text-xl text-[#861F35]">
                        ₹{selectedPlan.price_inr.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <button
                    onClick={() => setStep(2)}
                    className="rounded-2xl border border-[#EBDCCB] px-5 py-2.5 text-sm font-semibold"
                  >
                    Back
                  </button>
                  <button
                    disabled={wizardBusy}
                    onClick={() => void handleCreateApplication()}
                    className="rounded-2xl bg-[#861F35] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#64172F] disabled:opacity-50"
                  >
                    {wizardBusy ? "Creating Application..." : "Continue to Payment"}
                  </button>
                </div>
              </div>
            )}

            {step === 4 && selectedPlan && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  Application created: <strong className="font-mono">{createdCode}</strong>. Complete UPI payment below
                  to submit for verification.
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="flex flex-col items-center rounded-2xl border border-[#EBDCCB] bg-[#FFF7ED] p-5 text-center">
                    <QrCode size={22} className="text-[#861F35]" />
                    <p className="mt-1 text-xs font-bold uppercase">Scan &amp; Pay via UPI</p>
                    {generatedQr && (
                      <img src={generatedQr} alt="UPI QR Code" className="mt-3 h-48 w-48 rounded-2xl border bg-white p-2" />
                    )}
                    <div className="mt-3 text-sm font-bold">{paymentSettings?.upi_name}</div>
                    <div className="font-mono text-xs text-[#861F35]">{paymentSettings?.upi_id}</div>
                    <div className="mt-2 text-lg font-black">
                      Amount: ₹{selectedPlan.price_inr.toLocaleString("en-IN")}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-xs text-[#6F6158]">{paymentSettings?.instructions}</p>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase">UTR / Transaction Reference No.</label>
                      <input
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value)}
                        placeholder="e.g., 412345678901"
                        className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#861F35]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase">Payment Screenshot (JPG / PNG / WEBP)</label>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#EBDCCB] bg-[#FFF7ED] px-4 py-5 text-sm font-semibold hover:border-[#861F35]">
                        <UploadSimple size={18} />
                        <span>{paymentFile ? paymentFile.name : "Upload Screenshot"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => setPaymentFile(e.target.files?.[0] ?? null)}
                        />
                      </label>
                    </div>
                    <button
                      disabled={wizardBusy}
                      onClick={() => void handleSubmitPayment()}
                      className="w-full rounded-2xl bg-[#861F35] py-3 text-sm font-bold text-white hover:bg-[#64172F] disabled:opacity-50"
                    >
                      {wizardBusy ? "Uploading Proof..." : "Submit Payment & Application"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle size={52} weight="fill" className="mx-auto text-emerald-600" />
                <h3 className="text-2xl font-extrabold">Application Submitted for Verification</h3>
                <p className="text-sm text-[#6F6158]">
                  Your application ID is <strong className="font-mono text-[#861F35]">{createdCode}</strong>. Your stall
                  account will activate once Admin verifies your UTR payment and assigns a manager.
                </p>
                <button
                  onClick={() => {
                    navigate("track");
                    void handleTrack();
                  }}
                  className="rounded-2xl bg-[#861F35] px-6 py-3 text-sm font-bold text-white"
                >
                  Track Application Progress
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: REQUEST TRACKING */}
        {tab === "track" && (
          <section className="mx-auto max-w-3xl space-y-6">
            <form
              onSubmit={handleTrack}
              className="rounded-3xl border border-[#EBDCCB] bg-white p-6 shadow-sm"
            >
              <h2 className="text-2xl font-extrabold">Track Onboarding Application</h2>
              <p className="mt-1 text-xs text-[#6F6158]">
                Enter your COLOURS &apos;27 Application ID and registered mobile number.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <input
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="COL27-OWN-XXXXXX"
                  className="rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 font-mono text-sm"
                />
                <input
                  value={trackMobile}
                  onChange={(e) => setTrackMobile(e.target.value)}
                  placeholder="Registered Mobile (+91...)"
                  className="rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm"
                />
                <button
                  disabled={trackBusy}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#861F35] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#64172F]"
                >
                  <MagnifyingGlass size={16} />
                  {trackBusy ? "Checking..." : "Track Status"}
                </button>
              </div>
              {trackError && <p className="mt-3 text-sm text-rose-700">{trackError}</p>}
            </form>

            {tracked && (
              <div className="space-y-5 rounded-3xl border border-[#EBDCCB] bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBDCCB] pb-4">
                  <div>
                    <div className="font-mono text-xs font-bold text-[#861F35]">
                      {tracked.application.applicationCode}
                    </div>
                    <h3 className="text-xl font-extrabold">{tracked.application.stallName}</h3>
                    <p className="text-xs text-[#6F6158]">
                      Stall {tracked.application.stallNumber} · {tracked.application.planName} (₹
                      {tracked.application.quotedAmountInr.toLocaleString("en-IN")})
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${
                      STATUS_LABELS[tracked.application.status]?.color ?? "bg-stone-100"
                    }`}
                  >
                    {STATUS_LABELS[tracked.application.status]?.label ?? tracked.application.status}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
                  {PROGRESS_STEPS.map((st, idx) => {
                    const currentIdx = PROGRESS_STEPS.findIndex((s) => s.key === tracked.application.status);
                    const done = currentIdx >= idx;
                    return (
                      <div
                        key={st.key}
                        className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-bold ${
                          done
                            ? "border-[#861F35] bg-[#861F35] text-white"
                            : "border-[#EBDCCB] bg-[#FFF7ED] text-[#6F6158]"
                        }`}
                      >
                        {st.label}
                      </div>
                    );
                  })}
                </div>

                {(tracked.application.rejectionReason || tracked.application.resubmissionNotes) && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                    <strong>Note:</strong>{" "}
                    {tracked.application.rejectionReason || tracked.application.resubmissionNotes}
                  </div>
                )}

                {["payment_pending", "resubmission_required"].includes(tracked.application.status) && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                    <div className="text-sm font-bold">Submit / Resubmit UPI Payment Proof</div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <input
                        value={resubmitUtr}
                        onChange={(e) => setResubmitUtr(e.target.value)}
                        placeholder="UTR Number"
                        className="rounded-xl border border-[#EBDCCB] bg-white px-3 py-2 font-mono text-sm"
                      />
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => setResubmitFile(e.target.files?.[0] ?? null)}
                        className="rounded-xl border border-[#EBDCCB] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <button
                      disabled={trackBusy || !resubmitFile || !resubmitUtr}
                      onClick={() => void handleResubmitPayment()}
                      className="rounded-xl bg-[#861F35] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      Submit Payment Proof
                    </button>
                  </div>
                )}

                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-[#6F6158]">Timeline</h4>
                  <div className="space-y-2">
                    {tracked.history.map((h, i) => (
                      <div key={i} className="flex items-start justify-between gap-4 rounded-xl bg-[#FFF7ED] px-3.5 py-2.5 text-xs">
                        <div>
                          <span className="font-bold">{STATUS_LABELS[h.to_status]?.label ?? h.to_status}</span>
                          {h.note && <p className="text-[#6F6158]">{h.note}</p>}
                        </div>
                        <span className="shrink-0 text-[#6F6158]">
                          {new Date(h.created_at).toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: OWNER DASHBOARD */}
        {tab === "dashboard" && (
          <section className="space-y-6">
            {!token ? (
              <form
                onSubmit={handleLogin}
                className="mx-auto max-w-md space-y-4 rounded-3xl border border-[#EBDCCB] bg-white p-6 shadow-sm"
              >
                <h2 className="text-2xl font-extrabold">Stall Owner Sign In</h2>
                <p className="text-xs text-[#6F6158]">
                  Sign in after your application has been approved and activated by the festival administrator.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setLoginMode("mobile")}
                    className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                      loginMode === "mobile" ? "bg-[#861F35] text-white" : "bg-[#FFF0E2]"
                    }`}
                  >
                    Mobile + Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginMode("email")}
                    className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                      loginMode === "email" ? "bg-[#861F35] text-white" : "bg-[#FFF0E2]"
                    }`}
                  >
                    Email + Password
                  </button>
                </div>
                <input
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder={loginMode === "mobile" ? "+919876543210" : "owner@example.com"}
                  className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm"
                />
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-[#EBDCCB] px-3.5 py-2.5 text-sm"
                />
                {loginError && <p className="text-xs text-rose-700">{loginError}</p>}
                <button
                  disabled={loginBusy}
                  className="w-full rounded-2xl bg-[#861F35] py-3 text-sm font-bold text-white"
                >
                  {loginBusy ? "Signing in..." : "Sign In to Owner Dashboard"}
                </button>
              </form>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-2xl font-extrabold">Stall Owner Dashboard</h2>
                  <button
                    onClick={() => {
                      setStoredToken(null);
                      setToken(null);
                      setDashboard(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#EBDCCB] bg-white px-4 py-2 text-xs font-bold"
                  >
                    <SignOut size={15} /> Sign Out
                  </button>
                </div>

                {dashError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    {dashError}
                  </div>
                )}
                {dashMessage && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                    {dashMessage}
                  </div>
                )}

                {dashboard && (
                  <div className="space-y-6">
                    {/* Overview cards */}
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-3xl border border-[#EBDCCB] bg-white p-5">
                        <div className="text-xs font-bold uppercase text-[#6F6158]">Assigned Stall</div>
                        <div className="mt-1 text-xl font-extrabold">{dashboard.stall?.name}</div>
                        <div className="text-xs text-[#861F35] font-bold">
                          Stall {dashboard.stall?.stall_number || dashboard.stall?.id}
                        </div>
                      </div>
                      <div className="rounded-3xl border border-[#EBDCCB] bg-white p-5">
                        <div className="text-xs font-bold uppercase text-[#6F6158]">Subscription Plan</div>
                        <div className="mt-1 text-xl font-extrabold">{dashboard.account.planName}</div>
                        <div className="text-xs text-[#6F6158]">
                          Menu capacity: {dashboard.menuItems.length} / {dashboard.account.maxFoodItems} items · Expires{" "}
                          {new Date(dashboard.account.expiresAt).toLocaleDateString("en-IN")}
                        </div>
                      </div>
                      <div className="rounded-3xl border border-[#EBDCCB] bg-white p-5">
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#6F6158]">
                          <UserCheck size={15} /> Assigned Manager
                        </div>
                        <div className="mt-1 text-lg font-extrabold">
                          {dashboard.assignedManager?.full_name || "Assigned"}
                        </div>
                        <div className="text-xs text-[#6F6158]">{dashboard.assignedManager?.email}</div>
                        {dashboard.assignedManager?.mobile && (
                          <div className="text-xs text-[#6F6158]">{dashboard.assignedManager.mobile}</div>
                        )}
                      </div>
                    </div>

                    {/* Menu Management */}
                    <div className="rounded-3xl border border-[#EBDCCB] bg-white p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-2 text-lg font-extrabold">
                          <ForkKnife size={20} className="text-[#861F35]" /> Menu Management (
                          {dashboard.menuItems.length}/{dashboard.account.maxFoodItems})
                        </h3>
                      </div>

                      <form onSubmit={handleAddMenuItem} className="grid gap-3 rounded-2xl bg-[#FFF7ED] p-4 md:grid-cols-12">
                        <input
                          required
                          value={newItemName}
                          onChange={(e) => setNewItemName(e.target.value)}
                          placeholder="Food item name"
                          className="rounded-xl border border-[#EBDCCB] bg-white px-3 py-2 text-sm md:col-span-3"
                        />
                        <input
                          required
                          type="number"
                          value={newItemPrice}
                          onChange={(e) => setNewItemPrice(e.target.value)}
                          placeholder="Price ₹"
                          className="rounded-xl border border-[#EBDCCB] bg-white px-3 py-2 text-sm md:col-span-2"
                        />
                        <select
                          value={newItemDiet}
                          onChange={(e) => setNewItemDiet(e.target.value as "veg" | "nonveg" | "egg")}
                          className="rounded-xl border border-[#EBDCCB] bg-white px-2.5 py-2 text-sm md:col-span-2"
                        >
                          <option value="veg">Veg</option>
                          <option value="nonveg">Non-Veg</option>
                          <option value="egg">Egg</option>
                        </select>
                        <input
                          value={newItemDesc}
                          onChange={(e) => setNewItemDesc(e.target.value)}
                          placeholder="Description"
                          className="rounded-xl border border-[#EBDCCB] bg-white px-3 py-2 text-sm md:col-span-3"
                        />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => setNewItemImageFile(e.target.files?.[0] ?? null)}
                          className="rounded-xl border border-[#EBDCCB] bg-white px-2 py-1.5 text-xs md:col-span-2"
                        />
                        <button
                          disabled={dashboard.menuItems.length >= dashboard.account.maxFoodItems}
                          className="rounded-xl bg-[#861F35] px-4 py-2 text-xs font-bold text-white disabled:opacity-40 md:col-span-12"
                        >
                          {dashboard.menuItems.length >= dashboard.account.maxFoodItems
                            ? `Plan limit (${dashboard.account.maxFoodItems} items) reached`
                            : "Add Food Item"}
                        </button>
                      </form>

                      <div className="divide-y divide-[#EBDCCB]">
                        {dashboard.menuItems.map((item) => (
                          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="flex items-center gap-3">
                              {item.image && (
                                <img src={item.image} alt={item.name} className="h-12 w-12 rounded-xl object-cover" />
                              )}
                              <div>
                                <div className="font-bold">
                                  {item.name} · ₹{Number(item.price).toLocaleString("en-IN")}
                                </div>
                                <div className="text-xs text-[#6F6158]">
                                  {item.diet.toUpperCase()} · {item.description || "No description"}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() =>
                                  void toggleOwnerMenuAvailability(item.id, !item.available).then(loadDashboard)
                                }
                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                  item.available ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"
                                }`}
                              >
                                {item.available ? "Available" : "Sold Out"}
                              </button>
                              <button
                                onClick={() => void deleteOwnerMenuItem(item.id).then(loadDashboard)}
                                className="rounded-full p-2 text-rose-600 hover:bg-rose-50"
                                title="Delete item"
                              >
                                <Trash size={16} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Offers Management */}
                    <div className="rounded-3xl border border-[#EBDCCB] bg-white p-6 space-y-4">
                      <h3 className="flex items-center gap-2 text-lg font-extrabold">
                        <Tag size={20} className="text-[#861F35]" /> Promotional Offers
                      </h3>
                      {!dashboard.account.entitlements?.homepage_offers ? (
                        <div className="flex items-center gap-2 rounded-2xl bg-[#FFF7ED] p-4 text-sm text-[#6F6158]">
                          <Lock size={18} /> Homepage promotional offers require the Growth or Premium subscription plan.
                        </div>
                      ) : (
                        <>
                          <form onSubmit={handleCreateOffer} className="grid gap-3 md:grid-cols-4">
                            <input
                              required
                              value={newOfferTitle}
                              onChange={(e) => setNewOfferTitle(e.target.value)}
                              placeholder="Offer title"
                              className="rounded-xl border border-[#EBDCCB] px-3 py-2 text-sm"
                            />
                            <input
                              required
                              type="number"
                              value={newOfferOriginal}
                              onChange={(e) => setNewOfferOriginal(e.target.value)}
                              placeholder="Original ₹"
                              className="rounded-xl border border-[#EBDCCB] px-3 py-2 text-sm"
                            />
                            <input
                              required
                              type="number"
                              value={newOfferPrice}
                              onChange={(e) => setNewOfferPrice(e.target.value)}
                              placeholder="Offer ₹"
                              className="rounded-xl border border-[#EBDCCB] px-3 py-2 text-sm"
                            />
                            <button className="rounded-xl bg-[#861F35] px-4 py-2 text-xs font-bold text-white">
                              Create Offer
                            </button>
                          </form>
                          <div className="space-y-2">
                            {dashboard.offers.map((o) => (
                              <div key={o.id} className="flex items-center justify-between rounded-xl bg-[#FFF7ED] px-4 py-2.5 text-sm">
                                <div>
                                  <span className="font-bold">{o.title}</span> · ₹{o.offer_price}{" "}
                                  <span className="line-through text-xs text-[#6F6158]">₹{o.original_price}</span>{" "}
                                  <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold">
                                    {o.approval_status}
                                  </span>
                                </div>
                                <button
                                  onClick={() => void deleteOwnerOffer(o.id).then(loadDashboard)}
                                  className="text-rose-600"
                                >
                                  <Trash size={16} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Payment History */}
                    <div className="rounded-3xl border border-[#EBDCCB] bg-white p-6">
                      <h3 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
                        <ClipboardText size={20} className="text-[#861F35]" /> Application &amp; Payment History
                      </h3>
                      <div className="space-y-2">
                        {dashboard.payments.map((p) => (
                          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFF7ED] px-4 py-2.5 text-xs">
                            <span>
                              <strong>{p.application_code}</strong> · UTR <span className="font-mono">{p.utr_number}</span>
                            </span>
                            <span>
                              ₹{p.amount_inr.toLocaleString("en-IN")} · <strong>{p.payment_status.toUpperCase()}</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
