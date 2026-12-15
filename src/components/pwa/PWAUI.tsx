import { cn } from "@/utils/cn";
import { usePWA } from "@/lib/pwa";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toast";

interface InstallBtnProps {
  variant?: "header" | "mobile" | "hero" | "footer";
  className?: string;
}

export function InstallAppButton({ variant = "header", className }: InstallBtnProps) {
  const { installed, triggerInstall } = usePWA();

  const onClick = async () => {
    const res = await triggerInstall();
    if (res === "installed") {
      toast("COLOURS 2027 App is already installed");
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={installed ? "App Installed" : "Install COLOURS App"}
      className={cn(
        "tap inline-flex shrink-0 items-center justify-center whitespace-nowrap font-bold leading-none transition-all duration-200",
        variant === "header" &&
          "min-h-10 gap-2 rounded-xl bg-[#F5B82E] px-3 text-[11px] uppercase tracking-wide text-[#241A16] shadow-sm hover:bg-[#e7aa20]",
        variant === "mobile" &&
          "min-h-8 gap-1 rounded-lg bg-[#F5B82E] px-1.5 text-[9px] uppercase tracking-normal text-[#241A16] shadow-sm",
        variant === "hero" &&
          "min-h-12 gap-2 rounded-xl border border-[#F5B82E]/50 bg-[#241A16]/80 px-5 text-sm text-[#F5B82E] shadow-lg backdrop-blur hover:bg-[#241A16]",
        variant === "footer" &&
          "min-h-11 gap-2 rounded-xl bg-[#F5B82E] px-5 text-xs uppercase tracking-wide text-[#241A16] shadow-md hover:bg-[#e7aa20]",
        installed && "!bg-[#FFF6DE]/20 !text-[#FFF6DE] border border-[#FFF6DE]/30",
        className,
      )}
    >
      <Icon name={installed ? "check" : "download"} size={variant === "mobile" ? 12 : 16} stroke={2.4} />
      <span>{installed ? "App Installed" : "INSTALL COLOURS APP"}</span>
    </button>
  );
}

export function PWAOverlays() {
  const {
    online,
    showInstallBanner,
    triggerInstall,
    dismissBanner,
    iosModalOpen,
    setIosModalOpen,
    helpModalOpen,
    setHelpModalOpen,
  } = usePWA();

  return (
    <>
      {/* Offline status banner */}
      {!online && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-[#F5B82E]/30 bg-[#241A16] px-4 py-2.5 text-center text-xs font-semibold text-[#FFF6DE]"
        >
          <span className="inline-flex items-center gap-2">
            <Icon name="alert" size={14} className="text-[#F5B82E]" />
            You're offline! Some COLOURS features need an internet connection.
          </span>
        </div>
      )}

      {/* Tasteful automatic install banner (shown once until dismissed) */}
      {showInstallBanner && (
        <aside
          aria-label="Install COLOURS 2027 App"
          className="animate-sheet fixed inset-x-3 bottom-[calc(5.6rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-[#F5B82E]/40 bg-[#082D50] p-4 text-white shadow-2xl lg:bottom-5 lg:left-auto lg:right-5"
        >
          <div className="flex items-start gap-3">
            <img
              src="/icons/icon-192.png"
              alt="COLOURS 2027"
              className="size-12 shrink-0 rounded-xl border border-white/15 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display text-base uppercase leading-tight text-[#F5B82E]">
                Get the COLOURS 2027 App
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#FFF6DE]/85">
                Install for faster access to food stalls, maps and your festival plans.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  className="tap inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#D94332] px-3.5 text-xs font-bold text-white hover:bg-[#c53828]"
                >
                  <Icon name="download" size={14} /> Install Now
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="tap inline-flex min-h-9 items-center rounded-xl border border-white/20 px-3 text-xs font-semibold text-[#FFF6DE]/80 hover:bg-white/10"
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {iosModalOpen && <IOSInstallModal onClose={() => setIosModalOpen(false)} />}
      {helpModalOpen && <UnsupportedInstallModal onClose={() => setHelpModalOpen(false)} />}
    </>
  );
}

function IOSInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Install COLOURS 2027 on iPhone or iPad">
      <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#082D50] p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icons/icon-192.png" alt="COLOURS 2027" className="size-12 rounded-2xl border border-white/15" />
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#F5B82E]">iPhone &amp; iPad</p>
              <h3 className="font-display text-xl uppercase">Add to Home Screen</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-full border border-white/20">
            <Icon name="close" size={15} />
          </button>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-[#FFF6DE]/90">
          <li className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#F5B82E] font-bold text-[#241A16]">1</span>
            <span>
              <strong>Tap Share</strong> in the Safari toolbar (<Icon name="share" size={14} className="inline text-[#F5B82E]" />).
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#F28C28] font-bold text-white">2</span>
            <span>
              Select <strong>Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#D94332] font-bold text-white">3</span>
            <span>
              <strong>Tap Add</strong> in the top-right corner.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-[#F5B82E] py-3 text-xs font-extrabold uppercase tracking-wider text-[#241A16]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

function UnsupportedInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Install COLOURS 2027 App">
      <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#641919] p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#F5B82E]">COLOURS 2027 Web App</p>
            <h3 className="font-display text-xl uppercase">Access Anytime</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-full border border-white/20">
            <Icon name="close" size={15} />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#FFF6DE]/85">
          Automatic home-screen installation isn’t supported in this browser window. Open{" "}
          <strong className="text-[#F5B82E]">https://food-festival-platform.netlify.app/</strong> in Chrome (Android/Desktop) or Safari (iPhone/iPad), or use your browser menu’s <em>Install / Add to Home Screen</em> option.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-[#F5B82E] py-3 text-xs font-extrabold uppercase tracking-wider text-[#241A16]"
        >
          Close
        </button>
      </div>
    </div>
  );
}
