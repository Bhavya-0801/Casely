// All requests go to /api on the same origin; Vercel forwards them to the backend.
// Same-origin keeps the session cookie first-party and lets it stay HttpOnly.

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal };

const RETRYABLE = new Set([502, 503, 504]);
let wakeListeners: ((waking: boolean) => void)[] = [];

/** Subscribe to "the server is waking up" (free hosting sleeps when idle). */
export function onWaking(fn: (waking: boolean) => void) {
  wakeListeners.push(fn);
  return () => {
    wakeListeners = wakeListeners.filter((f) => f !== fn);
  };
}

const setWaking = (v: boolean) => wakeListeners.forEach((f) => f(v));

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const method = opts.method ?? (opts.body || opts.form ? "POST" : "GET");
  const headers: Record<string, string> = { "X-Casely-Client": "web" };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  // Retry while the backend cold-starts: idempotent GETs only, up to ~70 s.
  const attempts = method === "GET" ? 8 : 1;
  for (let i = 0; i < attempts; i++) {
    let res: Response;
    try {
      res = await fetch(path, { method, headers, body, credentials: "same-origin", signal: opts.signal, cache: "no-store" });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      if (i < attempts - 1) {
        setWaking(true);
        await new Promise((r) => setTimeout(r, 2000 + i * 1500));
        continue;
      }
      setWaking(false);
      throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
    }
    if (RETRYABLE.has(res.status) && i < attempts - 1) {
      setWaking(true);
      await new Promise((r) => setTimeout(r, 2000 + i * 1500));
      continue;
    }
    setWaking(false);
    if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth/")) {
      window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }
    const isJson = res.headers.get("content-type")?.includes("application/json");
    const data = isJson ? await res.json().catch(() => ({})) : {};
    if (!res.ok) {
      const detail = (data as { detail?: unknown }).detail;
      const message =
        typeof detail === "string"
          ? detail
          : RETRYABLE.has(res.status)
            ? "The server is starting up. Try again in a few seconds."
            : `Request failed (${res.status}).`;
      throw new ApiError(res.status, message);
    }
    return data as T;
  }
  throw new ApiError(0, "Request failed.");
}

export const fetcher = <T,>(path: string) => api<T>(path);
