import { useCallback, useEffect, useState } from "react";
import { LoginScreen } from "./components/Login";
import { Shell } from "./components/Shell";
import { api, type ManagerProfile } from "./lib/api";
import { getAccessToken, managerSignOut, SESSION_ENDED_EVENT } from "./lib/session";
import { StoreProvider } from "./lib/store";
import { ThemeProvider } from "./lib/theme";

export function App() {
  return (
    <ThemeProvider>
      <Gate />
    </ThemeProvider>
  );
}

function Gate() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ManagerProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setAuthError(null);
    try {
      if (!getAccessToken()) return;
      const me = await api.me();
      if (me.profile.role !== "manager") setAuthError("This portal is only for stall owner accounts.");
      else if (me.profile.status === "suspended") setAuthError("Your account is suspended. Please contact the festival admin.");
      else setProfile(me.profile);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not check your sign-in.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
    const onEnded = (event: Event) => {
      setProfile(null);
      setAuthError((event as CustomEvent<string>).detail);
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, [loadSession]);

  const signOut = useCallback(async () => {
    try {
      await managerSignOut();
    } catch {
      // The local session is cleared even when the server cannot be reached.
    }
    history.replaceState(null, "", window.location.pathname);
    setAuthError(null);
    setProfile(null);
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <p role="status" className="card px-6 py-4 font-bold">Opening Stall Portal…</p>
      </div>
    );
  }

  if (!profile) return <LoginScreen error={authError} onLogin={loadSession} />;

  return (
    <StoreProvider profile={profile} setProfile={setProfile} signOut={signOut}>
      <Shell />
    </StoreProvider>
  );
}
