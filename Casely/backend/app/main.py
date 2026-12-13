import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from . import llm
from .config import get_settings
from .db import Base, SessionLocal, engine
from .ingest import resume_pending
from .routers import ask, auth, cases, documents, graph

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("casely")
settings = get_settings()

if settings.is_production and settings.secret_key.startswith("dev-only"):
    raise RuntimeError("SECRET_KEY must be set in production")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(engine)
    resume_pending()
    log.info("Casely API ready (AI: %s)", llm.provider_label() or "disabled")
    yield


app = FastAPI(
    lifespan=lifespan,
    title="Casely API",
    version="2.0.0",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.allowed_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "X-Casely-Client"],
)

UNSAFE = {"POST", "PUT", "PATCH", "DELETE"}


@app.middleware("http")
async def guard(request: Request, call_next):
    # CSRF defence: browsers can't add custom headers to cross-site form posts.
    if request.method in UNSAFE and request.url.path.startswith("/api/") and request.headers.get("x-casely-client") != "web":
        return JSONResponse({"detail": "Missing client header"}, status_code=403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = response.headers.get("Cache-Control", "no-store")
    if settings.is_production:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(x) for x in first.get("loc", [])[1:])
    msg = first.get("msg", "Invalid input").removeprefix("Value error, ")
    return JSONResponse({"detail": f"{field}: {msg}" if field else msg}, status_code=422)


@app.exception_handler(Exception)
async def unhandled(_request: Request, exc: Exception):
    log.exception("Unhandled error", exc_info=exc)
    return JSONResponse({"detail": "Something went wrong on the server."}, status_code=500)


@app.get("/api/health")
def health():
    db_ok = True
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001
        db_ok = False
    return {"ok": db_ok, "database": db_ok, "ai": llm.available(), "ai_provider": llm.provider_label() or None}


for r in (auth.router, cases.router, documents.router, graph.router, ask.router):
    app.include_router(r)
