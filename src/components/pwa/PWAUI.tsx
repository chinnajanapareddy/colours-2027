import { useState } from "react";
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
          "min-h-9 gap-2 rounded-full border border-white/45 bg-[#FFC928] px-3.5 text-[11px] uppercase tracking-wide text-[#17151B] shadow-[0_8px_20px_-6px_rgba(255,201,40,0.65)] hover:bg-[#ffd44d]",
        variant === "mobile" &&
          "min-h-8 gap-1 rounded-full border border-white/35 bg-[#FFC928] px-2.5 text-[9.5px] uppercase tracking-wide text-[#17151B] shadow-sm",
        variant === "hero" &&
          "glass-dark min-h-10 gap-2 rounded-full px-4 text-xs sm:min-h-12 sm:px-5 sm:text-sm text-[#FFC928] hover:bg-[#17151B]/90",
        variant === "footer" &&
          "min-h-11 gap-2 rounded-full border border-white/35 bg-[#FFC928] px-5 text-xs uppercase tracking-wide text-[#17151B] shadow-md hover:bg-[#ffd44d]",
        installed && "!bg-white/18 !text-[#FFF8E9] border border-white/30 backdrop-blur-md",
        className,
      )}
    >
      <Icon name={installed ? "check" : "download"} size={variant === "mobile" ? 12 : 16} stroke={2.4} />
      {variant === "mobile" ? (
        <span>
          {installed ? (
            "Installed"
          ) : (
            <>
              Install <span className="hidden min-[400px]:inline">App</span>
            </>
          )}
        </span>
      ) : (
        <span>{installed ? "App Installed" : "INSTALL COLOURS APP"}</span>
      )}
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
  const [popoverOpen, setPopoverOpen] = useState(false);

  return (
    <>
      {!online && (
        <div
          role="status"
          aria-live="polite"
          className="glass-dark border-b border-[#FFC928]/35 px-4 py-2 text-center text-xs font-semibold text-[#FFF8E9]"
        >
          <span className="inline-flex items-center gap-2">
            <Icon name="alert" size={14} className="text-[#FFC928]" />
            You're offline! Some COLOURS features need an internet connection.
          </span>
        </div>
      )}

      {showInstallBanner && (
        <div className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] left-3 z-40 sm:left-4 lg:bottom-5 lg:left-5">
          {popoverOpen && (
            <aside
              aria-label="Install COLOURS 2027 App"
              className="animate-pop glass-dark mb-2.5 w-60 rounded-2xl p-3.5 text-white"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src="/icons/icon-192.png"
                    alt=""
                    className="size-8 rounded-lg border border-white/25 object-cover"
                  />
                  <span className="text-xs font-bold text-[#FFC928]">COLOURS 2027 App</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPopoverOpen(false)}
                  aria-label="Close install prompt"
                  className="grid size-6 place-items-center rounded-full text-white/75 hover:bg-white/15"
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    void triggerInstall();
                  }}
                  className="tap inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FFC928] px-3 text-xs font-bold text-[#17151B] hover:bg-[#ffd44d]"
                >
                  <Icon name="download" size={13} /> Install App
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    dismissBanner();
                  }}
                  className="tap inline-flex min-h-8 items-center rounded-full border border-white/25 px-2.5 text-[11px] font-medium text-[#FFF8E9]/85 hover:bg-white/12"
                >
                  Hide
                </button>
              </div>
            </aside>
          )}

          <button
            type="button"
            onClick={() => setPopoverOpen((v) => !v)}
            aria-label="Install COLOURS 2027 App"
            aria-expanded={popoverOpen}
            className="tap glass-dark relative grid size-10 place-items-center overflow-hidden rounded-full ring-1 ring-white/40 transition hover:scale-105 sm:size-11"
          >
            <img src="/icons/icon-192.png" alt="COLOURS App" className="size-full object-cover" />
          </button>
        </div>
      )}

      {iosModalOpen && <IOSInstallModal onClose={() => setIosModalOpen(false)} />}
      {helpModalOpen && <UnsupportedInstallModal onClose={() => setHelpModalOpen(false)} />}
    </>
  );
}

function IOSInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[95] grid place-items-center bg-[#17151B]/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Install COLOURS 2027 on iPhone or iPad"
    >
      <div className="animate-pop glass-dark w-full max-w-sm rounded-3xl p-6 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icons/icon-192.png" alt="COLOURS 2027" className="size-12 rounded-2xl border border-white/25" />
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#FFC928]">iPhone &amp; iPad</p>
              <h3 className="font-display text-xl uppercase">Add to Home Screen</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full border border-white/25 hover:bg-white/10"
          >
            <Icon name="close" size={15} />
          </button>
        </div>

        <ol className="mt-5 space-y-2.5 text-sm text-[#FFF8E9]/90">
          <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#FFC928] font-bold text-[#17151B]">1</span>
            <span>
              <strong>Tap Share</strong> in Safari toolbar (<Icon name="share" size={14} className="inline text-[#FFC928]" />).
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#FF8A25] font-bold text-white">2</span>
            <span>
              Select <strong>Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#F0449B] font-bold text-white">3</span>
            <span>
              <strong>Tap Add</strong> in the top-right corner.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="tap mt-5 w-full rounded-full bg-[#FFC928] py-3 text-xs font-extrabold uppercase tracking-wider text-[#17151B] hover:bg-[#ffd44d]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

function UnsupportedInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[95] grid place-items-center bg-[#17151B]/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Install COLOURS 2027 App"
    >
      <div className="animate-pop glass-dark w-full max-w-sm rounded-3xl p-6 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[#FFC928]">COLOURS 2027 Web App</p>
            <h3 className="font-display text-xl uppercase">Access Anytime</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-full border border-white/25 hover:bg-white/10"
          >
            <Icon name="close" size={15} />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#FFF8E9]/85">
          Automatic home-screen installation isn’t supported in this browser window. Open{" "}
          <strong className="text-[#FFC928]">colours-2027-web.vercel.app</strong> in Chrome (Android/Desktop) or Safari
          (iPhone/iPad), or use your browser menu’s <em>Install / Add to Home Screen</em> option.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="tap mt-5 w-full rounded-full bg-[#FFC928] py-3 text-xs font-extrabold uppercase tracking-wider text-[#17151B] hover:bg-[#ffd44d]"
        >
          Close
        </button>
      </div>
    </div>
  );
}
