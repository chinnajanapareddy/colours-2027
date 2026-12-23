import { PencilSimpleIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Chips, Drawer, Empty, Field, PageTitle, PhotoPicker, cx } from "../components/ui";
import { api, type Offer, type OfferInput } from "../lib/api";
import { FESTIVAL_END, FESTIVAL_START, rupees, shortDate, today } from "../lib/festival";
import { useStore } from "../lib/store";

const TYPES = ["Combo", "Buy 1 Get 1", "Discount", "Happy hour"];

type Status = "live" | "scheduled" | "pending" | "rejected" | "expired";

const LABELS: Record<Status, string> = { live: "Live", scheduled: "Approved · starts soon", pending: "Waiting for approval", rejected: "Rejected · edit and resend", expired: "Ended" };

function statusOf(o: Offer): Status {
  if (o.approval_status !== "approved") return o.approval_status;
  if (o.valid_to < today()) return "expired";
  return o.valid_from > today() ? "scheduled" : "live";
}

export function Offers() {
  const { stall, offers, dropOffer, run, confirm } = useStore();
  const [editing, setEditing] = useState<Offer | "new" | null>(null);
  if (!stall) return null;

  const remove = async (offer: Offer) => {
    if (!(await confirm({ title: "Delete this offer?", body: `“${offer.title}” will be removed. This cannot be undone.`, action: "Delete" }))) return;
    await run(async () => {
      await api.deleteOffer(offer.id);
      dropOffer(offer.id);
    }, "Offer deleted.");
  };

  const add = (
    <Button variant="primary" onClick={() => setEditing("new")}>
      <PlusIcon size={18} weight="bold" /> New offer
    </Button>
  );

  return (
    <div className="space-y-5">
      <PageTitle title="Offers" sub="An admin approves new and edited offers before visitors see them." actions={add} />

      {offers.length === 0 ? (
        <Empty title="No offers yet" body="Combos and happy-hour deals help your stall stand out on the festival offers page." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {offers.map((offer) => {
            const status = statusOf(offer);
            const off = offer.original_price > 0 ? Math.round((1 - offer.offer_price / offer.original_price) * 100) : 0;
            return (
              <li key={offer.id} className="card lift flex flex-col overflow-hidden">
                <div className="relative">
                  <img src={offer.image} alt="" className={cx("aspect-video w-full object-cover", status === "expired" && "grayscale")} />
                  {off > 0 && <span className="absolute right-3 top-3 rounded-full bg-gold px-3 py-1 text-sm font-bold text-[#241914]">{off}% off</span>}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <span className={cx("status", `is-${status}`)}>{LABELS[status]}</span>
                  <p className="mt-2 text-xs font-semibold text-muted">{offer.type}</p>
                  <h2 className="text-lg font-bold">{offer.title}</h2>
                  {offer.description && <p className="mt-1 text-sm text-muted">{offer.description}</p>}
                  <p className="mt-3 text-2xl font-bold">
                    {rupees(offer.offer_price)} <span className="text-base font-normal text-muted line-through">{rupees(offer.original_price)}</span>
                  </p>
                  <p className="text-sm text-muted">{shortDate(offer.valid_from)} – {shortDate(offer.valid_to)}</p>
                  <div className="mt-auto flex gap-2 pt-4">
                    <Button className="flex-1" onClick={() => setEditing(offer)}><PencilSimpleIcon size={18} /> Edit</Button>
                    <Button variant="ghost" aria-label={`Delete ${offer.title}`} onClick={() => void remove(offer)}><TrashIcon size={18} /></Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && <OfferDrawer stallId={stall.id} fallbackImage={stall.image} offer={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function OfferDrawer({ stallId, fallbackImage, offer, onClose }: { stallId: string; fallbackImage: string; offer: Offer | null; onClose: () => void }) {
  const { menu, putOffer, run, setDirty, leaveGuard } = useStore();
  const [initial] = useState(() => ({
    title: offer?.title ?? "",
    type: offer?.type ?? "Combo",
    description: offer?.description ?? "",
    originalPrice: offer ? String(offer.original_price) : "",
    offerPrice: offer ? String(offer.offer_price) : "",
    validFrom: offer?.valid_from ?? FESTIVAL_START,
    validTo: offer?.valid_to ?? FESTIVAL_END,
    image: offer?.image ?? fallbackImage,
  }));
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const tooHigh = values.offerPrice !== "" && values.originalPrice !== "" && Number(values.offerPrice) > Number(values.originalPrice);
  const badDates = values.validFrom > values.validTo;

  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);

  const field = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (tooHigh || badDates) return;
    setBusy(true);
    const body: OfferInput = {
      ...values,
      title: values.title.trim(),
      type: values.type.trim(),
      description: values.description.trim(),
      originalPrice: Number(values.originalPrice),
      offerPrice: Number(values.offerPrice),
    };
    const ok = await run(async () => putOffer(offer ? await api.updateOffer(offer.id, body) : await api.createOffer(stallId, body)), "Offer sent for admin approval.");
    setBusy(false);
    if (ok) {
      setDirty(false);
      onClose();
    }
  };

  return (
    <Drawer
      title={offer ? "Edit offer" : "New offer"}
      onClose={() => void leaveGuard().then((yes) => { if (yes) onClose(); })}
      footer={<Button type="submit" form="offer-form" variant="primary" busy={busy} disabled={tooHigh || badDates}>Send for approval</Button>}
    >
      <form id="offer-form" onSubmit={submit} className="space-y-4">
        <PhotoPicker label="offer photo" value={values.image} className="aspect-video" onUploaded={(image) => setValues((v) => ({ ...v, image }))} />

        {!offer && menu.length > 0 && (
          <Field label="Start from a menu item" hint="Fills the title, price and photo.">
            <select
              className="input"
              defaultValue=""
              onChange={(e) => {
                const item = menu.find((m) => m.id === e.target.value);
                if (item) setValues((v) => ({ ...v, title: `${item.name} offer`.slice(0, 140), originalPrice: String(item.price), image: item.image || v.image }));
              }}
            >
              <option value="">Choose an item (optional)</option>
              {menu.map((m) => <option key={m.id} value={m.id}>{m.name} — {rupees(m.price)}</option>)}
            </select>
          </Field>
        )}

        <Field label="Offer title">
          <input {...field("title")} required minLength={2} maxLength={140} className="input" />
        </Field>
        <Field label="Offer type">
          <input {...field("type")} required minLength={2} maxLength={40} className="input" />
        </Field>
        <Chips value={values.type} onChange={(type) => setValues((v) => ({ ...v, type }))} options={TYPES.map((t) => [t, t])} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Usual price (₹)">
            <input {...field("originalPrice")} required type="number" min={0} step="0.01" inputMode="decimal" className="input" />
          </Field>
          <Field label="Offer price (₹)">
            <input {...field("offerPrice")} required type="number" min={0} step="0.01" inputMode="decimal" className="input" aria-invalid={tooHigh} />
          </Field>
          <Field label="From">
            <input {...field("validFrom")} required type="date" className="input" />
          </Field>
          <Field label="Until">
            <input {...field("validTo")} required type="date" className="input" aria-invalid={badDates} />
          </Field>
        </div>
        {tooHigh && <p role="alert" className="text-sm font-semibold text-bad">The offer price cannot be higher than the usual price.</p>}
        {badDates && <p role="alert" className="text-sm font-semibold text-bad">The end date must be on or after the start date.</p>}
        <Field label="Details" count={[values.description.length, 500]}>
          <textarea {...field("description")} rows={3} maxLength={500} className="input" />
        </Field>
      </form>
    </Drawer>
  );
}
