import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, PageTitle, PhotoPicker } from "../components/ui";
import { api, type Stall, type StallPatch } from "../lib/api";
import { useStore } from "../lib/store";

const read = (s: Stall) => ({
  name: s.name,
  tagline: s.tagline,
  description: s.description,
  gameName: s.game_name ?? "",
  gamePrice: s.game_price != null ? String(s.game_price) : "",
  gameDuration: s.game_duration ?? "",
  gameRules: s.game_rules ?? "",
});

export function StallPage({ stall }: { stall: Stall }) {
  const { putStall, run, setDirty } = useStore();
  const [form, setForm] = useState(() => read(stall));
  const [saved, setSaved] = useState(() => read(stall));
  const [busy, setBusy] = useState(false);
  const isGame = stall.main_category === "games";
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  const patch = (body: StallPatch, message: string) => run(async () => putStall(await api.updateStall(stall.id, body)), message);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body: StallPatch = { name: form.name.trim(), tagline: form.tagline.trim(), description: form.description.trim() };
    if (isGame) {
      body.gameName = form.gameName.trim() || null;
      body.gamePrice = form.gamePrice.trim() ? Number(form.gamePrice) : null;
      body.gameDuration = form.gameDuration.trim() || null;
      body.gameRules = form.gameRules.trim() || null;
    }
    await run(async () => {
      const next = await api.updateStall(stall.id, body);
      putStall(next);
      setForm(read(next));
      setSaved(read(next));
    }, "Stall details saved.");
    setBusy(false);
  };

  const position = stall.stall_number ? `Stall ${stall.stall_number}` : stall.slot_id ? `Position ${stall.slot_id}` : "Not assigned yet";

  return (
    <div className="space-y-6">
      <PageTitle title="My stall" sub="Photos save as soon as they upload. Text saves with the Save button." />

      <section className="card grid items-start gap-5 p-5 md:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 className="mb-2 font-bold">Cover photo</h2>
          <PhotoPicker label="cover" value={stall.image} className="aspect-[4/3]" onUploaded={(image) => patch({ image }, "Cover photo updated.")} />
          <p className="mt-2 text-xs text-muted">Shown on stall cards. Landscape works best, up to 3 MB.</p>
        </div>
        <div>
          <h2 className="mb-2 font-bold">Banner</h2>
          <PhotoPicker
            label="banner"
            value={stall.banner_url}
            className="aspect-[16/6]"
            onUploaded={(bannerUrl) => patch({ bannerUrl }, "Banner updated.")}
            onRemove={() => void patch({ bannerUrl: null }, "Banner removed.")}
          />
          <p className="mt-2 text-xs text-muted">The wide photo at the top of your public page. Without it the cover photo is used.</p>
        </div>
      </section>

      <form onSubmit={save} className="space-y-6">
        <section className="card space-y-4 p-5">
          <h2 className="text-xl font-bold">About your stall</h2>
          <Field label="Stall name" count={[form.name.length, 120]}>
            <input {...field("name")} required minLength={2} maxLength={120} className="input" />
          </Field>
          <Field label="Tagline" hint="One line that makes people stop by." count={[form.tagline.length, 180]}>
            <input {...field("tagline")} maxLength={180} className="input" />
          </Field>
          <Field label="Description" count={[form.description.length, 1500]}>
            <textarea {...field("description")} rows={5} maxLength={1500} className="input" />
          </Field>
        </section>

        {isGame && (
          <section className="card grid gap-4 p-5 sm:grid-cols-2">
            <h2 className="text-xl font-bold sm:col-span-2">Your game</h2>
            <div className="sm:col-span-2">
              <Field label="Game name">
                <input {...field("gameName")} maxLength={120} className="input" />
              </Field>
            </div>
            <Field label="Price per play (₹)">
              <input {...field("gamePrice")} type="number" min={0} step="0.01" inputMode="decimal" className="input" />
            </Field>
            <Field label="Play time" hint="For example: 3 minutes">
              <input {...field("gameDuration")} maxLength={80} className="input" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Rules and prizes" count={[form.gameRules.length, 1000]}>
                <textarea {...field("gameRules")} rows={4} maxLength={1000} className="input" />
              </Field>
            </div>
          </section>
        )}

        <section className="card p-5">
          <h2 className="text-xl font-bold">Allocation</h2>
          <p className="mt-1 text-sm text-muted">Set by the festival admin. Contact them to change it.</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["Location", position],
              ["Registered vendor", stall.vendor],
              ["Status", (stall.allocation_status ?? stall.status).replace("_", " ")],
            ].map(([term, value]) => (
              <div key={term}>
                <dt className="text-xs font-semibold text-muted">{term}</dt>
                <dd className="mt-0.5 font-bold first-letter:uppercase">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {dirty && (
          <div className="savebar">
            <p className="mr-auto text-sm font-semibold">Unsaved changes</p>
            <Button onClick={() => setForm(saved)} disabled={busy}>Undo</Button>
            <Button type="submit" variant="primary" busy={busy}>Save changes</Button>
          </div>
        )}
      </form>
    </div>
  );
}
