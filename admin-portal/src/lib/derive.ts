import type { Manager, Stall } from "./api";

/** A stall is managed through assignments, or through the legacy stalls.owner_id column. */
export const managersOf = (stall: Stall, managers: Manager[]) =>
  managers.filter((m) => m.assignedStallIds.includes(stall.id) || stall.owner_id === m.id);

export const stallLabel = (s?: Stall) => (s ? `${s.stall_number ? `#${s.stall_number} · ` : ""}${s.name}` : "Unknown stall");

export const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const when = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export const day = (iso: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(`${iso}T00:00:00`));
