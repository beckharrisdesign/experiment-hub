interface PageSpinnerProps {
  /** Shown under the spinner. Without it, screen readers hear "Loading". */
  label?: string;
}

/** Waiting state for the pages with the Peace Love & Compost look. */
export function PageSpinner({ label }: PageSpinnerProps) {
  return (
    <div
      role="status"
      className="flex min-h-96 flex-1 flex-col items-center justify-center gap-4"
    >
      <span className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      {label ? (
        <p className="text-small">{label}</p>
      ) : (
        <span className="sr-only">Loading</span>
      )}
    </div>
  );
}
