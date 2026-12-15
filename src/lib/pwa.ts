import { useEffect, useState } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "colours_2027_pwa_banner_dismissed";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedState = false;
let iosModalState = false;
let helpModalState = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function setIOSModalOpen(open: boolean) {
  iosModalState = open;
  emit();
}

export function setHelpModalOpen(open: boolean) {
  helpModalState = open;
  emit();
}

export function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOSDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
}

export function registerServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        reg.addEventListener("updatefound", () => {
          const next = reg.installing;
          if (!next) return;
          next.addEventListener("statechange", () => {
            if (next.state === "installed" && navigator.serviceWorker.controller) {
              next.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal: app still works without SW
      });
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installedState = true;
    emit();
  });
}

export function usePWA() {
  const [, setTick] = useState(0);
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const sub = () => setTick((t) => t + 1);
    listeners.add(sub);

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const mq = window.matchMedia("(display-mode: standalone)");
    const onMode = () => {
      if (isStandaloneMode()) installedState = true;
      sub();
    };
    mq.addEventListener("change", onMode);

    return () => {
      listeners.delete(sub);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      mq.removeEventListener("change", onMode);
    };
  }, []);

  const installed = installedState || isStandaloneMode();
  const canPromptNative = Boolean(deferredPrompt);
  const ios = isIOSDevice();

  const triggerInstall = async (): Promise<"installed" | "prompted" | "ios" | "unsupported"> => {
    if (installed) return "installed";
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        deferredPrompt = null;
        installedState = true;
      }
      emit();
      return "prompted";
    }
    if (ios) {
      setIOSModalOpen(true);
      return "ios";
    }
    setHelpModalOpen(true);
    return "unsupported";
  };

  const dismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage failure
    }
  };

  const showInstallBanner = !installed && !bannerDismissed && (canPromptNative || ios);

  return {
    online,
    installed,
    canPromptNative,
    isIOS: ios,
    showInstallBanner,
    iosModalOpen: iosModalState,
    setIosModalOpen: setIOSModalOpen,
    helpModalOpen: helpModalState,
    setHelpModalOpen: setHelpModalOpen,
    triggerInstall,
    dismissBanner,
  };
}
