# Casely frontend

Next.js 16 app. It talks only to `/api/*` on its own origin; `next.config.ts` forwards those requests to the backend (`BACKEND_URL`).

```bash
npm install
BACKEND_URL=http://localhost:8000 npm run dev
npm run lint && npm run typecheck && npm run build
```

- `app/(auth)`: sign-in and registration.
- `app/(app)/cases/[id]/*`: the case workspace (overview, evidence, timeline, network, money trail, calls, entities, ask, report, activity, settings).
- `components/case/CaseProvider.tsx`: loads a case once and shares it across pages; polls while documents are being analysed.
- `proxy.ts`: sends signed-out visitors to the sign-in page.
