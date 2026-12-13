# Casely

Investigation workspace for evidence-led casework. Upload case documents; Casely extracts the people, identifiers, events and money movements they record, and builds a timeline, relationship network, money trail and case brief with every item traced back to quoted source text.

- **Live app:** https://casely-swart.vercel.app
- `Casely/frontend`: Next.js app on Vercel. `/api/*` is proxied to the backend, so the browser only talks to one origin.
- `Casely/backend`: FastAPI service on Render, with Postgres. AI extraction and Q&A use OpenAI (or Grok, if only an xAI key is set).

## Security

- Passwords are hashed with **Argon2id**. Sessions are random 256-bit tokens in an HttpOnly, Secure, SameSite cookie; the database stores only their **SHA-256**.
- Client IP addresses are stored only as a keyed **HMAC-SHA256**.
- Every uploaded file gets a **SHA-256** fingerprint; downloads are refused if the stored bytes no longer match it.
- Each case has a **hash-chained activity log**: every entry's hash covers the previous one, and the chain is re-verified whenever the log is viewed.
- The AI API key lives only in the backend's environment on Render. It is never in the repository and never sent to the browser.
- Login, registration and AI endpoints are rate-limited. State-changing requests require a custom header (CSRF protection). Strict security headers and a Content Security Policy are set on both apps.
- AI output is checked against the source: extracted items and answer citations without a verbatim match in the document are discarded.

## Deploy

**Backend (Render).** `render.yaml` defines the API and a Postgres database. In Render: New → Blueprint → this repository. After the first deploy, open the `casely-api` service → Environment and add `OPENAI_API_KEY` (or `GROK_API_KEY`). Optional: `OPENAI_MODEL` to pin a model; otherwise the best current model is picked automatically.

**Frontend (Vercel).** Root directory `Casely/frontend`. Set `BACKEND_URL` to the Render service URL if it differs from the default in `next.config.ts`.

## Local development

```bash
# backend
cd Casely/backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
pytest -q

# frontend (another terminal)
cd Casely/frontend
npm install
BACKEND_URL=http://localhost:8000 npm run dev
```

New accounts start with a fictional sample case, *Operation Silent Ledger*, so every page has something to show.
