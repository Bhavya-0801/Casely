import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-start justify-center gap-3">
      <span className="font-mono text-[12px] text-dim">404</span>
      <h1 className="text-[22px] font-semibold">No record at this address</h1>
      <p className="max-w-md text-[13.5px] text-muted">
        The page you were looking for doesn&apos;t exist. It may have been renamed when the workspace was reorganised.
      </p>
      <div className="mt-2">
        <ButtonLink href="/">Back to overview</ButtonLink>
      </div>
    </div>
  );
}
