import { useEffect, useState, type FormEvent } from "react";
import { consumeGoogleRedirectIdToken, isFirebaseConfigured, signInWithGoogleIdToken } from "../lib/firebase";
import { managerSignIn, managerSignInWithGoogleToken } from "../lib/session";
import { ThemeToggleButton } from "../lib/theme";

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function LoginScreen({ error, onLogin }: { error: string | null; onLogin: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let active = true;
    consumeGoogleRedirectIdToken()
      .then(async (idToken) => {
        if (!idToken || !active) return;
        setGoogleSubmitting(true);
        await managerSignInWithGoogleToken(idToken);
        await onLogin();
      })
      .catch((err) => {
        if (active) setLocalError(getErrorMessage(err, "Google sign-in failed."));
      })
      .finally(() => {
        if (active) setGoogleSubmitting(false);
      });
    return () => {
      active = false;
    };
  }, [onLogin]);

  const onGoogleSignIn = async () => {
    setGoogleSubmitting(true);
    setLocalError(null);
    try {
      const idToken = await signInWithGoogleIdToken();
      if (!idToken) return;
      await managerSignInWithGoogleToken(idToken);
      await onLogin();
    } catch (err) {
      setLocalError(getErrorMessage(err, "Google sign-in failed."));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setLocalError(null);
    try {
      await managerSignIn(email, password);
      await onLogin();
    } catch (err) {
      setLocalError(getErrorMessage(err, "Unable to sign in. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const errMsg = localError ?? error;

  return (
    <div className="relative grid min-h-screen place-items-center p-4">
      <div className="fixed right-4 top-4 z-20">
        <ThemeToggleButton />
      </div>
      <div className="card page w-full max-w-md p-6 sm:p-8">
        <p className="text-sm font-bold text-brand">COLOURS 2027</p>
        <h1 className="mt-1 text-4xl font-bold tracking-tight">Stall Portal</h1>
        <p className="mt-1 text-sm text-muted">
          Sign in with the stall owner account the festival admin gave you.
        </p>

        {errMsg && (
          <div role="alert" className="mt-4 rounded-xl bg-soft p-3 text-sm font-semibold text-bad">
            {errMsg}
          </div>
        )}

        {isFirebaseConfigured() && <>
        <div className="mt-6">
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={googleSubmitting || submitting}
            className="btn btn-secondary w-full"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{googleSubmitting ? "Verifying Manager Google Account…" : "Continue with Google"}</span>
          </button>
        </div>

        <div className="mt-5 flex items-center gap-3 text-sm text-muted">
          <span className="h-px flex-1 bg-line" />
          <span>or use your email</span>
          <span className="h-px flex-1 bg-line" />
        </div>
        </>}

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="m-email" className="mb-1.5 block text-sm font-semibold">
              Email
            </label>
            <input
              id="m-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="m-pass" className="mb-1.5 block text-sm font-semibold">
              Password
            </label>
            <input
              id="m-pass"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary w-full"
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
