import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { STALLS, type Stall } from "@/data/stalls";
import { useFestival } from "@/lib/festival";
import { cn } from "@/utils/cn";
import { Photo, Sheet } from "./ui";

interface Request {
  id: string;
  stall: string;
  offer: string;
  days: string[];
  name: string;
  phone: string;
}

const KEY = "colours27.promos";
const DAYS = ["Thu 7", "Fri 8", "Sat 9"];

function read(): Request[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as Request[]) : [];
  } catch {
    return [];
  }
}

const promoted = STALLS.filter((s) => s.promo);

function Form({ onDone }: { onDone: () => void }) {
  const { say } = useFestival();
  const [stall, setStall] = useState(STALLS[0].id);
  const [offer, setOffer] = useState("");
  const [days, setDays] = useState<string[]>(["Fri 8"]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState<Request[]>(read);

  const text = () =>
    [
      `COLOURS ’27 stall promotion request`,
      `Stall: ${STALLS.find((s) => s.id === stall)?.name} (${STALLS.find((s) => s.id === stall)?.number})`,
      `Offer: ${offer || "—"}`,
      `Days: ${days.join(", ") || "—"}`,
      `Contact: ${name || "—"}, ${phone || "—"}`,
    ].join("\n");

  const submit = () => {
    const req: Request = { id: `p-${Date.now()}`, stall, offer: offer.trim(), days, name: name.trim(), phone: phone.trim() };
    const next = [req, ...saved];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      say("This phone is out of room. Remove an older request first.");
      return;
    }
    setSaved(next);
    setOffer("");
    say("Saved. Send it to the fest team from here.");
  };

  return (
    <div className="p-5 pb-8 md:p-7">
      <h3 className="text-3xl leading-none font-semibold tracking-[-0.02em] font-stretch-110%">Promote your stall</h3>
      <p className="mt-2 max-w-[30rem] leading-snug text-mute">
        Promoted stalls run at the top of Food Street with their offer on show. Fill this in and send it to the fest team — nothing leaves this page on its own.
      </p>

      <label className="mt-6 block">
        <span className="text-[0.9375rem] font-semibold">Your stall</span>
        <select value={stall} onChange={(e) => setStall(e.target.value)} className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink">
          {STALLS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.number}. {s.name}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-4 block">
        <span className="text-[0.9375rem] font-semibold">The offer</span>
        <input
          value={offer}
          onChange={(e) => setOffer(e.target.value)}
          maxLength={70}
          placeholder="Two punugulu free with any chai"
          className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink"
        />
      </label>

      <fieldset className="mt-4">
        <legend className="text-[0.9375rem] font-semibold">Which days</legend>
        <div className="mt-2 flex gap-1.5">
          {DAYS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={days.includes(d)}
              onClick={() => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]))}
              className={cn("h-11 flex-1 rounded-[3px] px-3 font-semibold transition-colors", days.includes(d) ? "bg-ink text-white" : "bg-mist hover:bg-line")}
            >
              {d}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[0.9375rem] font-semibold">Contact name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink" />
        </label>
        <label className="block">
          <span className="text-[0.9375rem] font-semibold">Phone</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={15} className="mt-1.5 h-12 w-full rounded-[3px] border border-line px-3 outline-offset-2 outline-ink" />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={submit} className="h-12 flex-1 rounded-[3px] bg-ink px-5 font-semibold text-white hover:bg-soot sm:flex-none">
          Save the request
        </button>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text());
              say("Copied. Paste it to the fest team.");
            } catch {
              window.prompt("Copy this request", text());
            }
          }}
          className="flex h-12 items-center gap-2 rounded-[3px] border border-ink/25 px-5 font-semibold hover:border-ink"
        >
          <CopyIcon size={17} weight="bold" />
          Copy to send
        </button>
      </div>

      {saved.length > 0 && (
        <div className="mt-8 border-t border-line pt-5">
          <p className="text-[0.9375rem] font-semibold uppercase tracking-[0.14em] text-mute">Saved on this phone</p>
          <ul className="mt-3 space-y-3">
            {saved.map((r) => (
              <li key={r.id} className="flex items-start gap-3 border-t border-line pt-3">
                <CheckIcon size={18} weight="bold" className="mt-1 shrink-0 text-sport" />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="font-semibold">{STALLS.find((s) => s.id === r.stall)?.name}</span>
                  {r.offer && <span className="block text-mute">{r.offer}</span>}
                  <span className="block text-[0.9375rem] text-mute">{r.days.join(", ")}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = saved.filter((x) => x.id !== r.id);
                    localStorage.setItem(KEY, JSON.stringify(next));
                    setSaved(next);
                  }}
                  className="shrink-0 text-[0.9375rem] font-semibold underline underline-offset-4 hover:text-mute"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" onClick={onDone} className="mt-8 h-12 w-full rounded-[3px] border border-ink/25 font-semibold hover:border-ink">
        Back to Food Street
      </button>
    </div>
  );
}

/** Sponsored placements at the top of Food Street, plus the form to ask for one. */
export function Promote() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="mt-10 md:mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b-2 border-ink pb-2">
          <p className="text-[0.9375rem] font-semibold uppercase tracking-[0.16em]">Promoted on Food Street</p>
          <button type="button" onClick={() => setOpen(true)} className="text-[0.9375rem] font-semibold underline-offset-4 hover:underline">
            Promote your stall
          </button>
        </div>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {promoted.map((s) => (
            <li key={s.id} className="flex gap-4 bg-white p-3.5">
              <span className="h-24 w-24 shrink-0 overflow-hidden bg-food">
                <Photo id={s.photo} alt={s.alt} sizes="96px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-faint">Promoted</span>
                <span className="mt-1 block text-xl leading-tight font-semibold">{s.name}</span>
                <span className="mt-1 block leading-snug text-mute">{s.promo!.offer}</span>
                <span className="mt-1.5 block text-[0.9375rem] font-medium">{s.promo!.until}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} label="Promote your stall">
        <Form onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

export type { Stall };
