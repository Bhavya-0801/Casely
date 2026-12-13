import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-start justify-center gap-3 px-8 sm:px-16">
      <span className="font-mono text-[12px] text-dim">404</span>
      <h1 className="text-[22px] font-semibold">Page not found</h1>
      <p className="max-w-md text-[13.5px] text-muted">The address may be mistyped, or the page has moved.</p>
      <Link href="/cases" className="mt-2 inline-flex h-8 items-center rounded-md border border-line bg-raised px-3 text-[13px] font-medium hover:bg-hover">
        Go to cases
      </Link>
    </div>
  );
}
