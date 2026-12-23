import { useCallback, useEffect, useState } from "react";
import { LoginScreen } from "./components/Login";
import { Shell } from "./components/Shell";
import { api } from "./lib/api";
import { clearSession, getAccessToken, SESSION_ENDED_EVENT, signOut as endOnServer, type AdminProfile } from "./lib/session";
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
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onEnded = (event: Event) => {
      setProfile(null);
      setNotice((event as CustomEvent<string>).detail);
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    // Resume this tab's session. The server still enforces admin + authenticator on every request.
    void (async () => {
      try {
        if (!getAccessToken()) return;
        const me = await api.me();
        if (me.profile.role === "admin" && me.profile.status === "active" && me.user.otpAuthenticated) setProfile(me.profile);
        else clearSession();
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Could not check your sign-in.");
      } finally {
        setLoading(false);
      }
    })();
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await endOnServer();
    } catch {
      // The local session is cleared even when the server cannot be reached.
    }
    history.replaceState(null, "", window.location.pathname);
    setNotice(null);
    setProfile(null);
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <p role="status" className="card px-6 py-4 font-bold">Opening Admin Panel…</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <LoginScreen
        notice={notice}
        onSignedIn={(p) => {
          setNotice(null);
          setProfile(p);
        }}
      />
    );
  }

  return (
    <StoreProvider>
      <Shell profile={profile} signOut={signOut} />
    </StoreProvider>
  );
}
