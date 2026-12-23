import { SignOutIcon } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, PageTitle } from "../components/ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

export function Account() {
  const { profile, setProfile, signOut, run, say, confirm, setDirty, leaveGuard } = useStore();
  const [fullName, setFullName] = useState(profile.full_name);
  const [mobile, setMobile] = useState(profile.mobile ?? "");
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState<"profile" | "password" | null>(null);
  const dirty = fullName !== profile.full_name || mobile !== (profile.mobile ?? "") || Boolean(currentPassword || newPassword || repeat);

  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("profile");
    await run(async () => {
      const res = await api.updateMe({ fullName: fullName.trim(), mobile: mobile.trim() || null });
      setProfile(res.profile);
      setFullName(res.profile.full_name);
      setMobile(res.profile.mobile ?? "");
    }, "Contact details saved.");
    setBusy(null);
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== repeat) return say("The two new passwords do not match.", "error");
    if (!(await confirm({ title: "Change password?", body: "You will be signed out on every device and need to sign in again.", action: "Change password" }))) return;
    setBusy("password");
    const ok = await run(() => api.changePassword({ currentPassword, newPassword }), "Password changed. Please sign in again.");
    setBusy(null);
    if (ok) {
      setDirty(false);
      setTimeout(() => void signOut(), 1500);
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle
        title="Account"
        sub={profile.email}
        actions={<Button onClick={() => void leaveGuard().then(async (yes) => { if (yes) await signOut(); })}><SignOutIcon size={18} weight="bold" /> Sign out</Button>}
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <form onSubmit={saveProfile} className="card space-y-4 p-5">
          <h2 className="text-xl font-bold">Contact details</h2>
          <Field label="Your name">
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" className="input" />
          </Field>
          <Field label="Mobile number" hint="So the festival team can reach you.">
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} type="tel" maxLength={20} autoComplete="tel" className="input" />
          </Field>
          <Button type="submit" variant="primary" busy={busy === "profile"}>Save details</Button>
        </form>
        <form onSubmit={savePassword} className="card space-y-4 p-5">
          <h2 className="text-xl font-bold">Password</h2>
          <Field label="Current password">
            <input value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required type="password" autoComplete="current-password" className="input" />
          </Field>
          <Field label="New password" hint="At least 8 characters.">
            <input value={newPassword} onChange={(e) => setNew(e.target.value)} required minLength={8} type="password" autoComplete="new-password" className="input" />
          </Field>
          <Field label="Repeat new password">
            <input value={repeat} onChange={(e) => setRepeat(e.target.value)} required minLength={8} type="password" autoComplete="new-password" className="input" />
          </Field>
          <Button type="submit" variant="primary" busy={busy === "password"}>Change password</Button>
        </form>
      </div>
    </div>
  );
}
