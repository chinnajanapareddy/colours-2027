import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { login, setupTotp, type AdminProfile, type LoginResult } from "../lib/session";
import { ThemeToggleButton } from "../lib/theme";
import { Button, Field } from "./ui";

export function LoginScreen({ notice, onSignedIn }: { notice: string | null; onSignedIn: (p: AdminProfile) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [next, setNext] = useState<Exclude<LoginResult, { step: "done" }> | null>(null);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (next?.step === "setup") void QRCode.toDataURL(next.otpauthUri, { margin: 1, width: 200 }).then(setQr);
  }, [next]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (next?.step === "setup") {
        onSignedIn(await setupTotp(email, password, next.secret, code));
        return;
      }
      const result = await login(email, password, next ? code : undefined);
      if (result.step === "done") onSignedIn(result.profile);
      else setNext(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    setNext(null);
    setCode("");
    setQr("");
    setError(null);
  };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="fixed right-4 top-4"><ThemeToggleButton /></div>
      <form onSubmit={submit} className="card pop w-full max-w-md space-y-4 p-8">
        <div>
          <p className="text-sm font-bold text-brand">COLOURS 2027</p>
          <h1 className="text-3xl font-bold">Admin Panel</h1>
          <p className="mt-1 text-sm text-muted">
            {!next ? "Administrator accounts only." : next.step === "code" ? "Enter the 6-digit code from your authenticator app." : "First sign-in: add this account to an authenticator app, then enter its code."}
          </p>
        </div>

        {(error ?? notice) && <p role="alert" className="text-sm font-semibold text-bad">{error ?? notice}</p>}

        {!next && (
          <>
            <Field label="Email">
              <input className="input" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </>
        )}

        {next?.step === "setup" && (
          <div className="grid justify-items-center gap-3">
            {qr && <img src={qr} alt="QR code for your authenticator app" width={200} height={200} className="rounded-xl bg-white" />}
            <p className="text-xs text-muted">Or type this key into the app:</p>
            <code data-testid="totp-secret" className="secret w-full text-center">{next.secret}</code>
          </div>
        )}

        {next && (
          <Field label="Authenticator code">
            <input className="input text-center text-2xl tracking-[.4em]" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </Field>
        )}

        <Button type="submit" variant="primary" busy={busy} className="w-full">{!next ? "Continue" : "Sign in"}</Button>
        {next && <Button variant="ghost" onClick={back} className="w-full">Back</Button>}
      </form>
    </div>
  );
}
