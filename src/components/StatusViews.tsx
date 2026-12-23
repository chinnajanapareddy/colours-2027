import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { cn } from "@/utils/cn";

export function LoadingBlock({ label = "Loading from COLOURS '27 backend…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-4 py-8" role="status" aria-live="polite">
      <p className="text-sm font-semibold text-mute">{label}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-44 animate-pulse rounded-[4px] border border-line bg-mist p-5" />
        ))}
      </div>
    </div>
  );
}

export function ErrorBlock({
  title = "Unable to load data from backend",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn("flex flex-col items-start justify-between gap-4 rounded-[4px] border border-music/30 bg-music/5 p-5 sm:flex-row sm:items-center", className)}
    >
      <div className="flex items-start gap-3">
        <WarningCircleIcon size={22} weight="bold" className="mt-0.5 shrink-0 text-music" />
        <div>
          <p className="font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-sm text-mute">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[3px] bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-soot"
        >
          <ArrowClockwiseIcon size={16} weight="bold" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyBlock({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[4px] border border-line bg-mist/60 p-8 text-center">
      <p className="text-lg font-semibold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-mute">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function BackendGapNotice({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[4px] border border-ink/15 bg-mist px-4 py-3 text-sm text-mute">
      <span className="font-semibold text-ink">{title}: </span>
      {body}
    </div>
  );
}
