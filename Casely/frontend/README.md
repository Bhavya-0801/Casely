# Casely frontend

Next.js app for Casely, an evidence-grounded investigation workspace. It ships with one fictional demonstration case, **Operation Silent Ledger (CR-2026-0842)**.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
```

## How it's organised

| Path | What it is |
| --- | --- |
| `lib/case.ts` | The case record: people, identifiers, transfers, calls, events, links. Every number in the UI is derived from here. |
| `lib/evidence-text.ts` | The six source documents, generated from `../data/.../documents` by `npm run sync:evidence`. |
| `lib/assistant.ts` | "Ask the record": calls the backend if configured, otherwise answers from the case record with citations. |
| `lib/activity.ts` | Per-browser activity log shown on the Activity page. |
| `components/shell` | Sidebar, mobile drawer, top bar and ⌘K search. |
| `components/ui.tsx` | Shared building blocks (panels, stats, tags, document and entity links). |
| `app/*` | One folder per page. |

## Backend (optional)

Set `NEXT_PUBLIC_API_URL` to the deployed FastAPI service to route assistant questions to it. Without it the site makes no network calls and runs entirely on the built-in record.

All identities and records are fictional.
