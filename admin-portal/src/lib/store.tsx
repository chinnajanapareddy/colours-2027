import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "./api";

type Data = Awaited<ReturnType<typeof api.load>>;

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

interface Store extends Data {
  loading: boolean;
  loaded: boolean;
  loadError: string | null;
  reload: () => Promise<void>;
  /** Runs a change, reloads from the server, reports the outcome, and returns whether it worked. */
  run: (action: () => Promise<unknown>, success: string) => Promise<boolean>;
  say: (text: string, tone?: Toast["tone"]) => void;
  confirm: (options: Omit<Confirm, "resolve">) => Promise<boolean>;
  toasts: Toast[];
  pendingConfirm: Confirm | null;
  answerConfirm: (yes: boolean) => void;
}

const EMPTY: Data = { stalls: [], menu: [], managers: [], offers: [], slotCount: 0 };
const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const value = useContext(Ctx);
  if (!value) throw new Error("useStore needs StoreProvider");
  return value;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<Confirm | null>(null);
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
      setData(await api.load());
      setLoaded(true);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load festival data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value: Store = {
    ...data,
    loading,
    loaded,
    loadError,
    reload,
    say,
    run: async (action, success) => {
      try {
        await action();
        say(success);
        return true;
      } catch (error) {
        say(error instanceof Error ? error.message : "That change could not be saved.", "error");
        return false;
      } finally {
        await reload();
      }
    },
    confirm: (options) => new Promise((resolve) => setPendingConfirm({ ...options, resolve })),
    toasts,
    pendingConfirm,
    answerConfirm: (yes) => {
      pendingConfirm?.resolve(yes);
      setPendingConfirm(null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
