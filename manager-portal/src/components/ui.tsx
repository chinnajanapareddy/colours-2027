import { CameraIcon, CircleNotchIcon, ForkKnifeIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { api, type Diet } from "../lib/api";
import { useStore } from "../lib/store";

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "secondary",
  busy,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button type="button" {...props} disabled={props.disabled || busy} className={cx("btn", `btn-${variant}`, className)}>
      {busy && <CircleNotchIcon size={18} weight="bold" className="animate-spin" />}
      {children}
    </button>
  );
}

export function Field({ label, hint, count, children }: { label: string; hint?: string; count?: [number, number]; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-semibold">
        {label}
        {count && <span aria-hidden="true" className="text-xs font-normal text-muted">{count[0]}/{count[1]}</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="switch">
      <span />
    </button>
  );
}

const DIETS: Record<Diet, { label: string; color: string }> = {
  veg: { label: "Veg", color: "#1e8a4c" },
  nonveg: { label: "Non-veg", color: "#b3261e" },
  egg: { label: "Egg", color: "#c98a00" },
};

/** The square-and-dot food mark used on Indian menus. */
export function DietMark({ diet }: { diet: Diet }) {
  return (
    <span title={DIETS[diet].label} className="grid size-4 shrink-0 place-items-center rounded-[3px] border-2" style={{ borderColor: DIETS[diet].color }}>
      <span className="size-1.5 rounded-full" style={{ background: DIETS[diet].color }} />
      <span className="sr-only">{DIETS[diet].label}</span>
    </span>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card grid justify-items-center gap-2 p-10 text-center">
      <ForkKnifeIcon size={40} className="text-muted" />
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: Array<[T, string]> }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {options.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className="chip">
          {label}
        </button>
      ))}
    </div>
  );
}

/** Tap or drop a photo. Uploads immediately and hands back the stored URL. */
export function PhotoPicker({
  value,
  onUploaded,
  onRemove,
  label,
  className,
}: {
  value?: string | null;
  onUploaded: (url: string) => void | Promise<unknown>;
  onRemove?: () => void;
  label: string;
  className?: string;
}) {
  const { say } = useStore();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      await onUploaded(await api.uploadImage(file));
    } catch (error) {
      say(error instanceof Error ? error.message : "Upload failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!busy) void upload(e.dataTransfer.files[0]);
        }}
        className={cx("photo-picker", over && "is-over", className)}
      >
        {value && <img src={value} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className={cx("photo-label", value && "has-photo")}>
          {busy ? <CircleNotchIcon size={22} weight="bold" className="animate-spin" /> : <CameraIcon size={22} weight="bold" />}
          {busy ? "Uploading…" : value ? `Change ${label}` : `Add ${label}`}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {value && onRemove && (
        <button type="button" onClick={onRemove} className="mt-1.5 text-xs font-semibold text-muted underline underline-offset-4">
          Remove {label}
        </button>
      )}
    </div>
  );
}

/** Keeps keyboard focus inside a modal layer and closes it on Escape. */
function useModal(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const node = ref.current!;
    node.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      // Only the top-most layer reacts.
      const layers = document.querySelectorAll("[role=dialog]");
      if (layers[layers.length - 1] !== node) return;
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab") return;
      const items = [...node.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select, textarea, a[href]")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (!document.querySelector("[role=dialog]")) document.body.style.overflow = "";
      opener?.focus();
    };
  }, []);
  return ref;
}

export function Drawer({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  const ref = useModal(onClose);
  const titleId = useId();
  return (
    <div className="fixed inset-0 z-40">
      <div className="backdrop" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className="drawer">
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id={titleId} className="text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="icon-btn">
            <XIcon size={20} weight="bold" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">{footer}</footer>
      </div>
    </div>
  );
}

export function Overlays() {
  const { toasts, pendingConfirm } = useStore();
  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-60 grid justify-items-center gap-2 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:justify-items-end">
        {toasts.map((t) => (
          <p key={t.id} className={cx("toast", t.tone === "error" && "is-error")}>{t.text}</p>
        ))}
      </div>
      {pendingConfirm && <ConfirmDialog />}
    </>
  );
}

function ConfirmDialog() {
  const { pendingConfirm, answerConfirm } = useStore();
  const ref = useModal(() => answerConfirm(false));
  if (!pendingConfirm) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="backdrop" onClick={() => answerConfirm(false)} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={pendingConfirm.title} className="card pop relative w-full max-w-sm p-6">
        <h2 className="text-xl font-bold">{pendingConfirm.title}</h2>
        <p className="mt-2 text-sm text-muted">{pendingConfirm.body}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => answerConfirm(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => answerConfirm(true)}>{pendingConfirm.action}</Button>
        </div>
      </div>
    </div>
  );
}
