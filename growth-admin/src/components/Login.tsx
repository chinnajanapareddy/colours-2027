import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { login, setupTotp, type AdminProfile, type LoginResult } from "../lib/session";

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

  return (
    <div className="grid min-h-screen place-items-center bg-[#f8f9fb] p-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-[#e5e7eb] bg-white p-8 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-6 grid-cols-7 overflow-hidden rounded-[4px]" aria-hidden="true">
              <span className="bg-[#c22770]" />
              <span className="bg-[#f9b503]" />
              <span className="bg-[#1848c6]" />
              <span className="bg-[#d7281e]" />
              <span className="bg-[#0e8d3b]" />
              <span className="bg-[#7030a0]" />
              <span className="bg-[#f26419]" />
            </span>
            <p className="text-xs font-extrabold tracking-widest text-[#101114] uppercase">COLOURS ’27</p>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-[#101114]">Growth Command Center</h1>
          <p className="mt-1 text-sm text-[#5a5e69]">
            {!next
              ? "Private administrator access only."
              : next.step === "code"
                ? "Enter the 6-digit authenticator code."
                : "Scan this QR code with your authenticator app."}
          </p>
        </div>

        {(error ?? notice) && <p role="alert" className="text-sm font-semibold text-[#d7281e]">{error ?? notice}</p>}

        {!next && (
          <>
            <label className="block space-y-1 text-xs font-bold uppercase text-[#5a5e69]">
              <span>Admin Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#dcdfe5] px-3 text-sm font-medium text-[#101114]"
              />
            </label>
            <label className="block space-y-1 text-xs font-bold uppercase text-[#5a5e69]">
              <span>Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#dcdfe5] px-3 text-sm font-medium text-[#101114]"
              />
            </label>
          </>
        )}

        {next && (
          <div className="space-y-3">
            {next.step === "setup" && qr && <img src={qr} alt="TOTP QR code" className="mx-auto rounded-xl border p-2" />}
            <label className="block space-y-1 text-xs font-bold uppercase text-[#5a5e69]">
              <span>6-digit Authenticator Code</span>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#dcdfe5] px-3 text-center font-mono text-lg font-bold tracking-widest text-[#101114]"
              />
            </label>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full rounded-full bg-[#101114] text-xs font-extrabold tracking-wider text-white uppercase hover:bg-[#272a30] disabled:opacity-50"
        >
          {busy ? "Verifying…" : next ? "Verify & Enter" : "Sign In"}
        </button>
      </form>
    </div>
  );
}
