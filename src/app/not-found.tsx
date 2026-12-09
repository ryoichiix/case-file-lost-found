import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl space-y-4">
      <p className="font-type text-amber">Case not found</p>
      <h1 className="text-3xl font-bold text-paper">This case file does not exist.</h1>
      <p className="text-muted">The link may be mistyped, or the case was never filed.</p>
      <Link href="/" className="inline-block rounded-md bg-amber px-4 py-2 font-semibold text-ink">
        Back to the case board
      </Link>
    </div>
  );
}
