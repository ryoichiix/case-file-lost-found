"use client";

/** Route-level error boundary with a retry; storage outages surface here as a friendly message. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl space-y-4">
      <h1 className="text-3xl font-bold text-paper">Something went wrong.</h1>
      <p className="text-muted">This page could not be loaded. Please try again.</p>
      <button
        type="button"
        onClick={reset}
        className="rounded-md bg-amber px-4 py-2 font-semibold text-ink"
      >
        Try again
      </button>
    </div>
  );
}
