import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type ManagerProfile, type MenuItem, type Offer, type Stall } from "./api";

interface Toast {
  id: number;
  text: string;
  tone: "ok" | "error";
}

interface Confirm {
  title: string;
  body: string;
  action: string;
  resolve: (yes: boolean) => void;
}

interface Store {
  profile: ManagerProfile;
  setProfile: (p: ManagerProfile) => void;
  signOut: () => Promise<void>;

  loading: boolean;
  loadError: string | null;
  reload: () => Promise<void>;

  stalls: Stall[];
  stall: Stall | null;
  selectStall: (id: string) => void;
  /** Menu and offers of the selected stall only. */
  menu: MenuItem[];
  offers: Offer[];

  putStall: (s: Stall) => void;
  putItem: (m: MenuItem) => void;
  dropItem: (id: string) => void;
  putOffer: (o: Offer) => void;
  dropOffer: (id: string) => void;

  /** Runs a save, reports success or failure as a toast, and returns whether it worked. */
  run: (action: () => Promise<unknown>, success: string) => Promise<boolean>;
  say: (text: string, tone?: Toast["tone"]) => void;
  confirm: (options: Omit<Confirm, "resolve">) => Promise<boolean>;
  toasts: Toast[];
  pendingConfirm: Confirm | null;
  answerConfirm: (yes: boolean) => void;

  /** Set while a form holds unsaved edits, so navigation can warn first. */
  setDirty: (dirty: boolean) => void;
  leaveGuard: () => Promise<boolean>;
}

const Ctx = createContext<Store | null>(null);
const STALL_KEY = "colours_manager_stall";

export function useStore(): Store {
  const value = useContext(Ctx);
  if (!value) throw new Error("useStore needs StoreProvider");
  return value;
}

const upsert = <T extends { id: string }>(list: T[], row: T): T[] =>
  list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row];

export function StoreProvider({
  profile,
  setProfile,
  signOut,
  children,
}: {
  profile: ManagerProfile;
  setProfile: (p: ManagerProfile) => void;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [allMenu, setMenu] = useState<MenuItem[]>([]);
  const [allOffers, setOffers] = useState<Offer[]>([]);
  const [stallId, setStallId] = useState(() => localStorage.getItem(STALL_KEY) ?? "");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<Confirm | null>(null);
  const dirty = useRef(false);
  const nextToast = useRef(0);

  const say = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = ++nextToast.current;
    setToasts((list) => [...list.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), tone === "error" ? 6000 : 3000);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.load();
      setStalls(data.stalls);
      setMenu(data.menuItems);
      setOffers(data.offers);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load your stalls.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const stall = stalls.find((s) => s.id === stallId) ?? stalls[0] ?? null;
  const menu = useMemo(() => allMenu.filter((m) => m.stall_id === stall?.id), [allMenu, stall?.id]);
  const offers = useMemo(() => allOffers.filter((o) => o.stall_id === stall?.id), [allOffers, stall?.id]);

  const confirm = useCallback(
    (options: Omit<Confirm, "resolve">) => new Promise<boolean>((resolve) => setPendingConfirm({ ...options, resolve })),
    [],
  );

  const setDirty = useCallback((next: boolean) => {
    dirty.current = next;
  }, []);

  const leaveGuard = useCallback(async () => {
    if (!dirty.current) return true;
    const yes = await confirm({ title: "Discard unsaved changes?", body: "Your edits have not been saved yet.", action: "Discard" });
    if (yes) dirty.current = false;
    return yes;
  }, [confirm]);

  const value: Store = {
    profile,
    setProfile,
    signOut,
    loading,
    loadError,
    reload,
    stalls,
    stall,
    selectStall: (id) => {
      localStorage.setItem(STALL_KEY, id);
      setStallId(id);
    },
    menu,
    offers,
    putStall: (row) => setStalls((list) => upsert(list, row)),
    putItem: (row) => setMenu((list) => upsert(list, row)),
    dropItem: (id) => setMenu((list) => list.filter((x) => x.id !== id)),
    putOffer: (row) => setOffers((list) => upsert(list, row)),
    dropOffer: (id) => setOffers((list) => list.filter((x) => x.id !== id)),
    run: async (action, success) => {
      try {
        await action();
        say(success);
        return true;
      } catch (error) {
        say(error instanceof Error ? error.message : "That change could not be saved.", "error");
        return false;
      }
    },
    say,
    confirm,
    toasts,
    pendingConfirm,
    answerConfirm: (yes) => {
      pendingConfirm?.resolve(yes);
      setPendingConfirm(null);
    },
    setDirty,
    leaveGuard,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
