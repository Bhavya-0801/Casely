import { Mark } from "@/components/ui";

const POINTS = [
  ["Every finding has a source", "Entities, links and events are extracted from your documents and kept only when the quoted text is really there."],
  ["See the case as a whole", "Timeline, relationship network and money trail are built from the same record."],
  ["Evidence you can stand behind", "Each file is fingerprinted with SHA-256, and every action is written to a tamper-evident log."],
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(420px,520px)]">
      <aside className="hidden flex-col justify-between border-r border-line bg-surface px-12 py-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <Mark className="size-7 text-fg" />
          <span className="text-[16px] font-semibold">Casely</span>
        </div>
        <div className="max-w-lg">
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.02em]">Investigation workspace for evidence-led casework.</h1>
          <ul className="mt-10 space-y-6">
            {POINTS.map(([t, d]) => (
              <li key={t} className="border-l border-line-strong pl-4">
                <div className="text-[14px] font-medium">{t}</div>
                <div className="mt-1 text-[13.5px] leading-relaxed text-muted">{d}</div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[12px] text-dim">Casely assists investigators. It does not determine guilt.</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Mark className="size-7 text-fg" />
            <span className="text-[16px] font-semibold">Casely</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
