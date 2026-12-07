import os
import io
import json
import hmac
import logging
import lasio
import numpy as np
from dotenv import load_dotenv
from groq import Groq
from fastapi import FastAPI, File, UploadFile, HTTPException, BackgroundTasks, Depends, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
import psycopg2
from psycopg2.extras import RealDictCursor

load_dotenv()

groq_client = Groq(api_key=os.environ["GROQ_API_KEY"], timeout=30.0)
MODEL = "openai/gpt-oss-120b"

logger = logging.getLogger("welllog")

# ── Təhlükəsizlik ayarları ────────────────────────────────────────────────
# API_SECRET: Next.js proxy bu dəyəri X-API-Secret header-i ilə göndərir.
# Təyin olunmayıbsa server HEÇ BİR sorğunu qəbul etmir (yalnız ALLOW_INSECURE_DEV=1 ilə lokal inkişafda açıqdır).
API_SECRET = os.environ.get("WELLLOG_API_SECRET", "")
ALLOW_INSECURE_DEV = os.environ.get("ALLOW_INSECURE_DEV") == "1"
MAX_UPLOAD_BYTES = 5 * 1024 * 1024        # 5 MB LAS faylı
MAX_JSON_BYTES = 1 * 1024 * 1024          # 1 MB JSON sorğu
DEBUG_DOCS = os.environ.get("ENABLE_DOCS") == "1"


def require_api_secret(x_api_secret: str | None = Header(default=None)):
    if not API_SECRET:
        if ALLOW_INSECURE_DEV:
            return
        raise HTTPException(status_code=503, detail="Server konfiqurasiyası tamamlanmayıb")
    if not x_api_secret or not hmac.compare_digest(x_api_secret.encode(), API_SECRET.encode()):
        raise HTTPException(status_code=401, detail="İcazə yoxdur")


app = FastAPI(
    title="WellLogAI",
    docs_url="/docs" if DEBUG_DOCS else None,
    redoc_url=None,
    openapi_url="/openapi.json" if DEBUG_DOCS else None,
)

ALLOWED_ORIGINS = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:5173",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in ALLOWED_ORIGINS if o.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-API-Secret"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.middleware("http")
async def limit_body_size(request: Request, call_next):
    """Böyük sorğuları yaddaşa oxumazdan əvvəl rədd edir."""
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_UPLOAD_BYTES + 64 * 1024:
        return JSONResponse(status_code=413, content={"detail": "Sorğu çox böyükdür"})
    return await call_next(request)


def get_db():
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        return None
    conn = psycopg2.connect(db_url, cursor_factory=RealDictCursor)
    return conn


def init_db():
    conn = get_db()
    if conn is None:
        return
    with conn.cursor() as cur:
        cur.execute("""
            CREATE TABLE IF NOT EXISTS analyses (
                id SERIAL PRIMARY KEY,
                well_name TEXT,
                field_name TEXT,
                filename TEXT,
                ai_summary TEXT,
                curve_names TEXT[],
                zones_count JSONB,
                depth_min FLOAT,
                depth_max FLOAT,
                created_at TIMESTAMP DEFAULT NOW()
            )
        """)
    conn.commit()
    conn.close()


@app.on_event("startup")
def startup():
    init_db()


class QuestionRequest(BaseModel):
    question: str = Field(max_length=1000)
    depth: float | None = None
    log_data: dict


def classify_zone(gr, resd):
    if gr is None or resd is None:
        return "unknown"
    if gr > 80:
        return "shale"
    if resd > 200:
        return "oil"
    if resd > 50:
        return "gas"
    return "water"


def parse_las(content: bytes) -> dict:
    las = lasio.read(io.StringIO(content.decode("utf-8", errors="replace")))

    curves = {}
    for curve in las.curves:
        name = curve.mnemonic.strip()
        data = las[name].tolist()
        curves[name] = [None if (v is None or not np.isfinite(v)) else round(float(v), 4) for v in data]

    depth_key = next((k for k in curves if k.upper() in ("DEPT", "DEPTH", "MD")), None)
    if depth_key is None:
        raise ValueError("LAS faylında dərinlik (DEPT) sütunu tapılmadı")

    depths = curves[depth_key]
    gr_key = next((k for k in curves if k.upper() in ("GR", "GR_EDIT")), None)
    resd_key = next(
        (k for k in curves if k.upper() in ("RESD", "RT", "ILD", "RD", "RESISTIVITY")),
        None,
    )

    zones = [
        classify_zone(
            curves[gr_key][i] if gr_key else None,
            curves[resd_key][i] if resd_key else None,
        )
        for i in range(len(depths))
    ]

    well_info = {
        "well": getattr(getattr(las.well, "WELL", None), "value", "Unknown"),
        "field": getattr(getattr(las.well, "FLD", None), "value", ""),
        "company": getattr(getattr(las.well, "COMP", None), "value", ""),
    }

    return {
        "well_info": well_info,
        "depth_key": depth_key,
        "curves": curves,
        "zones": zones,
        "curve_names": [c for c in curves if c != depth_key],
    }


def ai_chat(prompt: str) -> str:
    response = groq_client.chat.completions.create(
        model=MODEL,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=800,
    )
    return response.choices[0].message.content


def save_analysis(filename: str, data: dict, ai_summary: str | None):
    conn = get_db()
    if conn is None:
        return
    try:
        depths = data["curves"][data["depth_key"]]
        valid_depths = [d for d in depths if d is not None]
        zones_count: dict = {}
        for z in data["zones"]:
            zones_count[z] = zones_count.get(z, 0) + 1

        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO analyses (well_name, field_name, filename, ai_summary, curve_names, zones_count, depth_min, depth_max)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                data["well_info"].get("well", "Unknown"),
                data["well_info"].get("field", ""),
                filename,
                ai_summary,
                data["curve_names"],
                json.dumps(zones_count),
                min(valid_depths) if valid_depths else None,
                max(valid_depths) if valid_depths else None,
            ))
        conn.commit()
    finally:
        conn.close()


@app.post("/upload", dependencies=[Depends(require_api_secret)])
async def upload_las(background: BackgroundTasks, file: UploadFile = File(...)):
    """Yalnız parse edir (sürətli). AI xülasəsi ayrıca /summary ilə gəlir."""
    if not file.filename or not file.filename.lower().endswith(".las"):
        raise HTTPException(status_code=400, detail="Yalnız .las faylı qəbul edilir")

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(256 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Fayl çox böyükdür (maks. 5 MB)")
        chunks.append(chunk)
    content = b"".join(chunks)

    try:
        data = parse_las(content)
    except Exception as e:
        logger.warning("LAS parse xətası: %s", e)
        raise HTTPException(status_code=422, detail="LAS faylı oxuna bilmədi. Format düzgün olduğundan əmin olun.")

    background.add_task(save_analysis, file.filename, data, None)

    return JSONResponse(content=data)


class SummaryRequest(BaseModel):
    wellInfo: dict = {}
    zonesCount: dict = {}
    sampleTable: str = Field(default="", max_length=200_000)


@app.post("/summary", dependencies=[Depends(require_api_secret)])
def summary(req: SummaryRequest):
    """Sync def — FastAPI bunu threadpool-da işlədir, event loop bloklanmır."""
    prompt = f"""Sən neft-qaz geofiziki loq analiticisən. Aşağıdakı quyu loq datasını analiz et.

Quyu məlumatı: {json.dumps(req.wellInfo, ensure_ascii=False)}
Zona paylanması: {json.dumps(req.zonesCount, ensure_ascii=False)}

Loq datası (seçmə nümunə):
{req.sampleTable}

Azərbaycan dilində 5-8 cümlə ilə proaktiv xülasə ver:
1. Əsas litologiya intervalları (şist, qum, karbonatlı və s.)
2. Potensial neft/qaz/su zonaları (konkret dərinlik aralıqları)
3. Ən maraqlı interval hansıdır və niyə
4. Ümumi qiymətləndirmə

Tələbəyə sadə, aydın dillə izah et."""
    try:
        return {"summary": ai_chat(prompt)}
    except Exception as e:
        logger.error("AI xətası: %s", e)
        raise HTTPException(status_code=502, detail="AI xidməti müvəqqəti əlçatan deyil")


@app.post("/ask", dependencies=[Depends(require_api_secret)])
def ask_question(req: QuestionRequest):
    curves = req.log_data.get("curves", {})
    depth_key = req.log_data.get("depth_key", "DEPT")
    depths = curves.get(depth_key, [])

    depth_context = ""
    if req.depth is not None and depths:
        diffs = [abs((d or 0) - req.depth) for d in depths]
        idx = diffs.index(min(diffs))
        values = {k: round(curves[k][idx], 2) for k in curves if curves[k][idx] is not None}
        depth_context = f"\nSeçilmiş dərinlik {req.depth} ft üçün dəyərlər: {json.dumps(values, ensure_ascii=False)}"

    prompt = f"""Sən neft-qaz geofiziki loq analiticisən. Tələbənin sualına Azərbaycan dilində cavab ver.

Quyu məlumatı: {json.dumps(req.log_data.get('well_info', {}), ensure_ascii=False)}
{depth_context}

Tələbənin sualı: {req.question}

Sadə, aydın dillə 3-6 cümlə ilə cavab ver. Texniki terminləri izah et."""

    return {"answer": ai_chat(prompt)}


@app.get("/health")
def health():
    return {"status": "ok"}
