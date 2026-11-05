"use client";

import type {
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

export const MIN_COMPLETED_ROUNDS_BEFORE_INSTALL = 2;

type InstallChoice = "accepted" | "dismissed";
export type InstallPromptResult = InstallChoice
  | "already_installed"
  | "manual_instructions"
  | "not_eligible"
  | "unavailable";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: InstallChoice; platform: string }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

interface PwaInstallContextValue {
  installed: boolean;
  manualInstallAvailable: boolean;
  promptAvailable: boolean;
  promptInstall: (completedRounds: number) => Promise<InstallPromptResult>;
}

const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const navigatorWithStandalone = navigator as NavigatorWithStandalone;
  return window.matchMedia("(display-mode: standalone)").matches
    || navigatorWithStandalone.standalone === true;
}

function isIosBrowser() {
  if (typeof navigator === "undefined") return false;
  const navigatorWithPlatform = navigator as Navigator & { platform?: string };
  return /iPad|iPhone|iPod/i.test(navigator.userAgent)
    || (navigatorWithPlatform.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function subscribeToStaticBrowserState() {
  return () => undefined;
}

export function isPwaInstallEligible({
  completedRounds,
  installed,
  manualInstallAvailable = false,
  promptAvailable,
}: {
  completedRounds: number;
  installed: boolean;
  manualInstallAvailable?: boolean;
  promptAvailable: boolean;
}) {
  return Number.isFinite(completedRounds)
    && completedRounds >= MIN_COMPLETED_ROUNDS_BEFORE_INSTALL
    && !installed
    && (promptAvailable || manualInstallAvailable);
}

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandaloneDisplay);
  const manualInstallAvailable = useSyncExternalStore(
    subscribeToStaticBrowserState,
    isIosBrowser,
    () => false,
  );

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent;
      promptEvent.preventDefault();
      setInstallPrompt(promptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    let cancelled = false;
    const registerServiceWorker = async () => {
      if (cancelled) return;
      try {
        await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      } catch {
        // Offline support is optional and must never block the core loop.
      }
    };

    if (document.readyState === "complete") {
      void registerServiceWorker();
    } else {
      window.addEventListener("load", registerServiceWorker, { once: true });
    }
    return () => {
      cancelled = true;
      window.removeEventListener("load", registerServiceWorker);
    };
  }, []);

  const promptInstall = useCallback(async (completedRounds: number): Promise<InstallPromptResult> => {
    if (!Number.isFinite(completedRounds)
      || completedRounds < MIN_COMPLETED_ROUNDS_BEFORE_INSTALL) return "not_eligible";
    if (installed) return "already_installed";
    if (!installPrompt) return manualInstallAvailable ? "manual_instructions" : "unavailable";

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") setInstalled(true);
      return choice.outcome;
    } catch {
      setInstallPrompt(null);
      return "unavailable";
    }
  }, [installPrompt, installed, manualInstallAvailable]);

  const value = useMemo<PwaInstallContextValue>(() => ({
    installed,
    manualInstallAvailable,
    promptAvailable: installPrompt !== null,
    promptInstall,
  }), [installPrompt, installed, manualInstallAvailable, promptInstall]);

  return (
    <PwaInstallContext.Provider value={value}>
      {children}
    </PwaInstallContext.Provider>
  );
}

export function usePwaInstallPrompt(completedRounds: number) {
  const context = useContext(PwaInstallContext);
  if (!context) {
    throw new Error("usePwaInstallPrompt must be used inside PwaInstallProvider");
  }

  const eligible = isPwaInstallEligible({
    completedRounds,
    installed: context.installed,
    manualInstallAvailable: context.manualInstallAvailable,
    promptAvailable: context.promptAvailable,
  });

  return {
    eligible,
    installed: context.installed,
    installMethod: context.promptAvailable
      ? "browser_prompt" as const
      : context.manualInstallAvailable
        ? "manual_ios" as const
        : "unavailable" as const,
    promptAvailable: context.promptAvailable,
    minimumCompletedRounds: MIN_COMPLETED_ROUNDS_BEFORE_INSTALL,
    promptInstall: () => context.promptInstall(completedRounds),
  };
}

interface PwaInstallButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  completedRounds: number;
  label?: string;
  onResult?: (result: InstallPromptResult) => void;
}

/**
 * Reusable, user-triggered install control. It renders only after at least two
 * completed rounds and never opens the browser prompt automatically.
 */
export function PwaInstallButton({
  completedRounds,
  label = "Install Unhappy Buster",
  onResult,
  className,
  disabled,
  ...buttonProps
}: PwaInstallButtonProps) {
  const { eligible, promptInstall } = usePwaInstallPrompt(completedRounds);
  const [prompting, setPrompting] = useState(false);
  const [showManualInstructions, setShowManualInstructions] = useState(false);

  if (!eligible) return null;

  const handleClick = async () => {
    if (prompting) return;
    setPrompting(true);
    const result = await promptInstall();
    setPrompting(false);
    setShowManualInstructions(result === "manual_instructions");
    onResult?.(result);
  };

  return (
    <div className="contents">
      <button
        {...buttonProps}
        type="button"
        onClick={() => void handleClick()}
        disabled={disabled || prompting}
        className={`min-h-11 rounded-full border-2 border-black bg-white px-5 py-2.5 font-bold shadow-[3px_3px_0_#000] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 ${className ?? ""}`}
      >
        {prompting ? "Opening install…" : label}
      </button>
      {showManualInstructions ? (
        <p role="status" className="col-span-full mt-3 max-w-xs text-sm font-semibold leading-relaxed">
          On iPhone or iPad, open the Share menu, then choose Add to Home Screen.
        </p>
      ) : null}
    </div>
  );
}
