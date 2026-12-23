import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getCurrentUser, logoutUser } from "@/services/api/auth";
import { getStoredSession } from "@/services/api/client";
import { getFestivalBundle } from "@/services/api/festival";
import type { FestivalBundle, UserProfile } from "@/services/api/types";

export interface DraftPlanItem {
  id: string;
  kind: "event" | "food" | "stall" | "activity";
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  venue?: string;
  costPerPerson?: number | null;
  stallId?: string;
  eventId?: string;
  mapLocationId?: string;
}

interface AppContextValue {
  bundle: FestivalBundle | null;
  festivalLoading: boolean;
  festivalError: string | null;
  reloadFestival: () => Promise<void>;
  user: UserProfile | null;
  authLoading: boolean;
  reloadUser: () => Promise<void>;
  logout: () => Promise<void>;
  draftItems: DraftPlanItem[];
  addDraftItem: (item: Omit<DraftPlanItem, "id">) => { conflict?: DraftPlanItem };
  removeDraftItem: (id: string) => void;
  clearDraftItems: () => void;
  toastText: string | null;
  showToast: (text: string) => void;
}

const DRAFT_KEY = "colours27.multipages.draft.v1";

function loadDraft(): DraftPlanItem[] {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as DraftPlanItem[]) : [];
  } catch {
    return [];
  }
}

function saveDraft(items: DraftPlanItem[]) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

export function findTimeConflict(
  existing: DraftPlanItem[],
  candidate: { date: string; startTime: string; endTime: string },
): DraftPlanItem | undefined {
  if (!candidate.startTime || !candidate.endTime || candidate.startTime === "Pending") return undefined;
  return existing.find((item) => {
    if (item.date !== candidate.date || !item.startTime || !item.endTime || item.startTime === "Pending") return false;
    return candidate.startTime < item.endTime && candidate.endTime > item.startTime;
  });
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [bundle, setBundle] = useState<FestivalBundle | null>(null);
  const [festivalLoading, setFestivalLoading] = useState(true);
  const [festivalError, setFestivalError] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [draftItems, setDraftItems] = useState<DraftPlanItem[]>(loadDraft);
  const [toastText, setToastText] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToastText(text);
    window.setTimeout(() => setToastText((prev) => (prev === text ? null : prev)), 3200);
  }, []);

  const reloadFestival = useCallback(async () => {
    setFestivalLoading(true);
    setFestivalError(null);
    try {
      const data = await getFestivalBundle();
      setBundle(data);
    } catch (err) {
      setFestivalError(err instanceof Error ? err.message : "Failed to load festival data from backend.");
    } finally {
      setFestivalLoading(false);
    }
  }, []);

  const reloadUser = useCallback(async () => {
    const session = getStoredSession();
    if (!session?.access_token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    setAuthLoading(true);
    try {
      const { profile } = await getCurrentUser();
      setUser(profile);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    showToast("Signed out");
  }, [showToast]);

  const addDraftItem = useCallback(
    (item: Omit<DraftPlanItem, "id">) => {
      const conflict = findTimeConflict(draftItems, item);
      const nextItem: DraftPlanItem = {
        ...item,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      const next = [...draftItems, nextItem];
      setDraftItems(next);
      saveDraft(next);
      showToast(conflict ? `Added "${item.title}" (overlaps with ${conflict.title})` : `Added "${item.title}" to My Plan`);
      return { conflict };
    },
    [draftItems, showToast],
  );

  const removeDraftItem = useCallback((id: string) => {
    setDraftItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveDraft(next);
      return next;
    });
  }, []);

  const clearDraftItems = useCallback(() => {
    setDraftItems([]);
    saveDraft([]);
  }, []);

  useEffect(() => {
    void reloadFestival();
    void reloadUser();
    const onAuthChanged = () => {
      void reloadUser();
    };
    window.addEventListener("colours-auth-changed", onAuthChanged);
    return () => window.removeEventListener("colours-auth-changed", onAuthChanged);
  }, [reloadFestival, reloadUser]);

  return (
    <AppContext.Provider
      value={{
        bundle,
        festivalLoading,
        festivalError,
        reloadFestival,
        user,
        authLoading,
        reloadUser,
        logout,
        draftItems,
        addDraftItem,
        removeDraftItem,
        clearDraftItems,
        toastText,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
