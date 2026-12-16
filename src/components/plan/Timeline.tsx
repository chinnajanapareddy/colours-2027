import { useState } from "react";
import { offers, rupee, slotForStall, stallById, stallNumber } from "@/data";
import { formatTime, planStore, toMinutes, type PlanItem } from "@/lib/plan";
import { Icon } from "../ui/Icon";
import { Button, Sticker } from "../ui/primitives";
import { cn } from "@/utils/cn";

export function Timeline({ items, groupSize, editable = true }: { items: PlanItem[]; groupSize: number; editable?: boolean }) {
  const sorted = [...items].sort((a, b) => a.time.localeCompare(b.time));
  return (
    <ol className="relative space-y-5 before:absolute before:bottom-6 before:left-[1.05rem] before:top-6 before:w-0.5 before:bg-[#9E2424]/20 sm:before:left-[5.6rem]">
      {sorted.map((it, i) => (
        <TimelineItem key={it.id} item={it} index={i} groupSize={groupSize} editable={editable} />
      ))}
    </ol>
  );
}

function TimelineItem({ item, index, groupSize, editable }: { item: PlanItem; index: number; groupSize: number; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  const stall = stallById(item.stallId);
  const slot = stall ? slotForStall(stall.id) : undefined;
  const offer = item.offerId ? offers.find((o) => o.id === item.offerId) : undefined;
  const endTime = (() => {
    const m = toMinutes(item.time) + item.durationMin;
    return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  })();

  return (
    <li style={{ animationDelay: `${index * 60}ms` }} className="animate-rise relative grid grid-cols-[2.2rem_1fr] gap-3 sm:grid-cols-[5rem_2.2rem_1fr] sm:gap-4">
      <div className="hidden pt-3 text-right sm:block">
        <p className="font-display text-base text-[#241A16] leading-none">{formatTime(item.time).replace(" ", "")}</p>
        <p className="mt-1 text-xs text-[#78665A]">{item.durationMin} min</p>
      </div>
      <span className="relative z-10 mt-2.5 grid size-[2.2rem] place-items-center rounded-full bg-[#D94332] text-xs font-bold text-white shadow-md">
        {index + 1}
      </span>
      <div className="card-fest p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-base text-[#241A16] sm:hidden">{formatTime(item.time)}</span>
          <Sticker tone="mustard">{item.activity}</Sticker>
          {offer && (
            <Sticker tone="orange">
              <Icon name="tag" size={11} /> {offer.type} available
            </Sticker>
          )}
          <span className="ml-auto hidden text-xs text-[#78665A] sm:inline">until {formatTime(endTime)}</span>
        </div>
        <h3 className="mt-2.5 font-display text-xl uppercase leading-snug text-[#241A16]">{item.dishName ?? "Browse the stall"}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs font-medium text-[#78665A]">
          <Icon name="store" size={14} className="text-[#F28C28]" />
          <span className="font-bold text-[#241A16]">{stall?.name ?? "Unknown stall"}</span>
          {stall && <span>· Stall {stallNumber(stall)}</span>}
          {slot && <span>· {{ top: "Top", right: "East", bottom: "Bottom", left: "West", pending: "Perimeter" }[slot.side]} row</span>}
        </p>

        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Stat label="Per person" value={rupee(item.costPerPerson)} />
          <Stat label={`For ${groupSize}`} value={rupee(item.costPerPerson * groupSize)} />
          <Stat label="Duration" value={`${item.durationMin} min`} />
        </dl>

        {editing && (
          <div className="mt-3 flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-[#241A16]/20 bg-[#FFF6DE] p-3">
            <label className="text-xs font-bold uppercase tracking-wider text-[#241A16]">
              Time
              <input
                type="time"
                value={item.time}
                onChange={(e) => e.target.value && planStore.updateItem(item.id, { time: e.target.value })}
                className="mt-1 block min-h-10 rounded-xl border border-[#241A16]/15 bg-white px-3 text-sm font-semibold"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-[#241A16]">
              Duration (min)
              <input
                type="number"
                min={10}
                max={180}
                step={5}
                value={item.durationMin}
                onChange={(e) => planStore.updateItem(item.id, { durationMin: Math.max(10, Number(e.target.value) || 30) })}
                className="mt-1 block min-h-10 w-28 rounded-xl border border-[#241A16]/15 bg-white px-3 text-sm font-semibold"
              />
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {stall && (
            <Button to={`/map?stall=${stall.id}`} tone="tomato" size="sm" icon="route">
              Navigate
            </Button>
          )}
          {stall && (
            <Button to={`/stalls/${stall.id}`} tone="cream" size="sm">
              Menu
            </Button>
          )}
          {editable && (
            <>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                aria-pressed={editing}
                aria-label="Edit stop"
                className={cn(
                  "tap grid size-10 place-items-center rounded-xl border transition",
                  editing ? "border-[#F28C28] bg-[#F5B82E] text-[#241A16]" : "border-[#241A16]/12 bg-white text-[#241A16]",
                )}
              >
                <Icon name="edit" size={15} />
              </button>
              <button
                type="button"
                onClick={() => planStore.removeItem(item.id)}
                aria-label="Remove stop"
                className="tap grid size-10 place-items-center rounded-xl border border-[#241A16]/12 bg-white text-[#D94332] transition hover:bg-[#FFF6DE]"
              >
                <Icon name="trash" size={15} />
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#FFF6DE] px-2 py-2">
      <dt className="text-[0.6rem] font-bold uppercase tracking-wider text-[#78665A]">{label}</dt>
      <dd className="font-display text-sm text-[#9E2424] sm:text-base">{value}</dd>
    </div>
  );
}
