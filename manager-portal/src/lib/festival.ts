export const FESTIVAL_START = "2027-01-07";
export const FESTIVAL_END = "2027-01-09";

/** Where the public site lives. Empty means the same origin, as in the Nginx deployment. */
export const PUBLIC_SITE = ((import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim() ?? "").replace(/\/+$/, "");

export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** The seeded placeholder photos all live under /img/. */
export const isStockPhoto = (url?: string | null) => !url || url.startsWith("/img/");
