import { useState } from "react";
import { Button, Chips, Drawer, Empty, PageTitle } from "../components/ui";
import { api, type Approval, type Offer } from "../lib/api";
import { day, managersOf, money, stallLabel, when } from "../lib/derive";
import { useStore } from "../lib/store";

const LABEL: Record<Approval, [string, string]> = { pending: ["Waiting for approval", "is-pending"], approved: ["Approved", "is-live"], rejected: ["Rejected", "is-rejected"] };

function useReview() {
  const { run, confirm } = useStore();
  return async (offer: Offer, decision: "approved" | "rejected") => {
    if (decision === "rejected" && !(await confirm({ title: `Reject “${offer.title}”?`, body: "It will not appear on the public site. The manager sees it as rejected, without a reason.", action: "Reject" }))) return false;
    return run(() => api.reviewOffer(offer.id, decision), decision === "approved" ? `${offer.title} approved.` : `${offer.title} rejected.`);
  };
}

function Actions({ offer, onDone }: { offer: Offer; onDone?: () => void }) {
  const review = useReview();
  const [busy, setBusy] = useState("");
  const act = async (decision: "approved" | "rejected") => {
    setBusy(decision);
    const ok = await review(offer, decision);
    setBusy("");
    if (ok) onDone?.();
  };
  return (
    <>
      {offer.approval_status !== "rejected" && <Button onClick={() => void act("rejected")} busy={busy === "rejected"} aria-label={`Reject ${offer.title}`}>Reject</Button>}
      {offer.approval_status !== "approved" && <Button variant="primary" onClick={() => void act("approved")} busy={busy === "approved"} aria-label={`Approve ${offer.title}`}>Approve</Button>}
    </>
  );
}

export function Offers() {
  const { offers, stalls, managers } = useStore();
  const [filter, setFilter] = useState<Approval | "all">("pending");
  const [open, setOpen] = useState("");

  const count = (s: Approval) => offers.filter((o) => o.approval_status === s).length;
  const shown = offers.filter((o) => filter === "all" || o.approval_status === filter);
  const selected = offers.find((o) => o.id === open);
  const stall = stalls.find((s) => s.id === selected?.stall_id);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const off = (o: Offer) => (o.original_price > o.offer_price ? `${Math.round((1 - o.offer_price / o.original_price) * 100)}% off` : "");

  return (
    <div className="space-y-5">
      <PageTitle title="Offers" sub="Only approved offers appear on the public site." />
      <Chips value={filter} onChange={setFilter} options={[["pending", `Pending (${count("pending")})`], ["approved", `Approved (${count("approved")})`], ["rejected", `Rejected (${count("rejected")})`], ["all", "All"]]} />
      {shown.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((o) => (
            <li key={o.id} className="card flex flex-col gap-3 p-4">
              <div className="flex gap-4">
                <img src={o.image} alt="" loading="lazy" className="size-20 rounded-xl object-cover" />
                <div className="min-w-0">
                  <h2 className="text-lg font-bold">{o.title}</h2>
                  <p className="text-sm text-muted">{stallLabel(stalls.find((s) => s.id === o.stall_id))}</p>
                  <p><strong>{money(o.offer_price)}</strong> <s className="text-muted">{money(o.original_price)}</s> <span className="text-sm text-good">{off(o)}</span></p>
                  <p className="text-sm text-muted">{day(o.valid_from)} to {day(o.valid_to)}{o.valid_to < today && " · ended"}</p>
                </div>
              </div>
              <span className={`status ${LABEL[o.approval_status][1]}`}>{LABEL[o.approval_status][0]}</span>
              <div className="mt-auto flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(o.id)} aria-label={`Details of ${o.title}`}>Details</Button>
                <Actions offer={o} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title={filter === "pending" ? "Nothing waiting" : "No offers here"} body={filter === "pending" ? "New and edited offers from stall managers appear here." : "Try another filter."} />
      )}
      {selected && (
        <Drawer title={selected.title} onClose={() => setOpen("")} footer={<><Button onClick={() => setOpen("")}>Close</Button><Actions offer={selected} onDone={() => setOpen("")} /></>}>
          <div className="space-y-4">
            <img src={selected.image} alt="" className="aspect-video w-full rounded-2xl object-cover" />
            <span className={`status inline-block ${LABEL[selected.approval_status][1]}`}>{LABEL[selected.approval_status][0]}</span>
            <p>{selected.description || <span className="text-muted">No description.</span>}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">Stall</dt><dd>{stallLabel(stall)}</dd>
              <dt className="text-muted">Manager</dt><dd>{(stall && managersOf(stall, managers).map((m) => m.full_name).join(", ")) || "None"}</dd>
              <dt className="text-muted">Type</dt><dd>{selected.type}</dd>
              <dt className="text-muted">Usual price</dt><dd>{money(selected.original_price)}</dd>
              <dt className="text-muted">Offer price</dt><dd>{money(selected.offer_price)} {off(selected)}</dd>
              <dt className="text-muted">Valid</dt><dd>{day(selected.valid_from)} to {day(selected.valid_to)}</dd>
              <dt className="text-muted">Submitted</dt><dd>{when(selected.created_at)}</dd>
              <dt className="text-muted">Last change</dt><dd>{when(selected.updated_at)}</dd>
            </dl>
          </div>
        </Drawer>
      )}
    </div>
  );
}
