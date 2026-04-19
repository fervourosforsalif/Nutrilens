from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import uuid
import base64
import tempfile
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta

from emergentintegrations.llm.chat import LlmChat, UserMessage, FileContentWithMimeType


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

app = FastAPI()
api_router = APIRouter(prefix="/api")

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)


# ----- Models -----
class Nutrition(BaseModel):
    calories: float = 0
    protein: float = 0  # grams
    carbs: float = 0
    fats: float = 0
    fiber: float = 0
    sugar: float = 0


class Scan(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    food_name: str
    description: str = ""
    nutrition: Nutrition
    ingredients: List[str] = []
    allergens: List[str] = []
    health_score: int = 0  # 0-100
    confidence: float = 0.0
    image_base64: str = ""
    meal_type: Optional[str] = None  # breakfast | lunch | dinner | snack
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AnalyzeRequest(BaseModel):
    image_base64: str
    mime_type: str = "image/jpeg"
    meal_type: Optional[str] = None


class UpdateMealRequest(BaseModel):
    meal_type: str


# ----- Helpers -----
SYSTEM_PROMPT = """You are a professional nutritionist and food analysis AI. Analyze the food in the image and return ONLY a valid JSON object (no markdown, no code fences) with this exact structure:

{
  "food_name": "Short name of the dish",
  "description": "One concise sentence describing the food",
  "nutrition": {
    "calories": <number>,
    "protein": <number grams>,
    "carbs": <number grams>,
    "fats": <number grams>,
    "fiber": <number grams>,
    "sugar": <number grams>
  },
  "ingredients": ["ingredient1", "ingredient2"],
  "allergens": ["dairy", "nuts", "gluten", "eggs", "soy", "shellfish"],
  "health_score": <integer 0-100>,
  "confidence": <float 0-1>
}

Only include allergens that are actually present. Health score: 100 = very healthy, 0 = very unhealthy. If no food is visible, return food_name "No food detected" with zeros. Return ONLY the JSON, nothing else."""


def _parse_llm_json(text: str) -> dict:
    """Robustly extract JSON from LLM response."""
    text = text.strip()
    # Strip markdown fences
    if text.startswith("```"):
        lines = text.split("\n")
        text = "\n".join(lines[1:-1]) if len(lines) > 2 else text.strip("`")
        if text.startswith("json"):
            text = text[4:].strip()
    # Find JSON body
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        text = text[start:end + 1]
    return json.loads(text)


async def analyze_food_image(image_base64: str, mime_type: str) -> dict:
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="EMERGENT_LLM_KEY not configured")

    # Strip data URL prefix if present
    if "," in image_base64 and image_base64.startswith("data:"):
        image_base64 = image_base64.split(",", 1)[1]

    # Decode and write to temp file (Gemini uses file path)
    try:
        img_bytes = base64.b64decode(image_base64)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid base64 image: {e}")

    ext = ".jpg" if "jpeg" in mime_type or "jpg" in mime_type else (".png" if "png" in mime_type else ".webp")
    tmp = tempfile.NamedTemporaryFile(suffix=ext, delete=False)
    tmp.write(img_bytes)
    tmp.close()

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"food-{uuid.uuid4()}",
            system_message=SYSTEM_PROMPT,
        ).with_model("gemini", "gemini-2.5-flash")

        file_content = FileContentWithMimeType(
            file_path=tmp.name,
            mime_type=mime_type,
        )
        message = UserMessage(
            text="Analyze this food image and return only the JSON.",
            file_contents=[file_content],
        )
        response = await chat.send_message(message)
        logger.info(f"LLM raw response: {response[:300]}")
        return _parse_llm_json(response)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}")
        raise HTTPException(status_code=502, detail="AI returned invalid JSON")
    except Exception as e:
        logger.exception("LLM analysis failed")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")
    finally:
        try:
            os.unlink(tmp.name)
        except Exception:
            pass


def _scan_to_dict(scan: Scan) -> dict:
    d = scan.model_dump()
    d["created_at"] = scan.created_at.isoformat()
    return d


def _doc_to_scan_response(doc: dict) -> dict:
    doc.pop("_id", None)
    # Remove heavy base64 for list endpoints
    return doc


# ----- Routes -----
@api_router.get("/")
async def root():
    return {"message": "Food Analyzer API"}


@api_router.post("/analyze")
async def analyze_endpoint(req: AnalyzeRequest):
    result = await analyze_food_image(req.image_base64, req.mime_type)

    nutrition = Nutrition(**result.get("nutrition", {}))
    scan = Scan(
        food_name=result.get("food_name", "Unknown food"),
        description=result.get("description", ""),
        nutrition=nutrition,
        ingredients=result.get("ingredients", []),
        allergens=result.get("allergens", []),
        health_score=int(result.get("health_score", 0)),
        confidence=float(result.get("confidence", 0.0)),
        image_base64=req.image_base64,
        meal_type=req.meal_type,
    )
    doc = _scan_to_dict(scan)
    await db.scans.insert_one(doc.copy())
    return _doc_to_scan_response(doc)


@api_router.get("/scans")
async def list_scans(q: Optional[str] = None, limit: int = 100):
    query = {}
    if q:
        query = {"food_name": {"$regex": q, "$options": "i"}}
    cursor = db.scans.find(query, {"image_base64": 0}).sort("created_at", -1).limit(limit)
    results = []
    async for doc in cursor:
        doc.pop("_id", None)
        results.append(doc)
    return results


@api_router.get("/scans/{scan_id}")
async def get_scan(scan_id: str):
    doc = await db.scans.find_one({"id": scan_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Scan not found")
    doc.pop("_id", None)
    return doc


@api_router.patch("/scans/{scan_id}/meal")
async def update_meal(scan_id: str, req: UpdateMealRequest):
    if req.meal_type not in ["breakfast", "lunch", "dinner", "snack", ""]:
        raise HTTPException(status_code=400, detail="Invalid meal_type")
    result = await db.scans.update_one(
        {"id": scan_id},
        {"$set": {"meal_type": req.meal_type or None}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Scan not found")
    return {"ok": True, "meal_type": req.meal_type or None}


@api_router.delete("/scans/{scan_id}")
async def delete_scan(scan_id: str):
    result = await db.scans.delete_one({"id": scan_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Scan not found")
    return {"ok": True}


@api_router.get("/today")
async def today_summary(date: Optional[str] = None):
    # Use UTC day boundary; client sends ISO date (YYYY-MM-DD) if needed
    if date:
        try:
            day = datetime.fromisoformat(date).replace(tzinfo=timezone.utc)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid date format")
    else:
        now = datetime.now(timezone.utc)
        day = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)

    next_day = day + timedelta(days=1)
    start_iso = day.isoformat()
    end_iso = next_day.isoformat()

    cursor = db.scans.find(
        {"created_at": {"$gte": start_iso, "$lt": end_iso}},
        {"image_base64": 0},
    ).sort("created_at", 1)

    meals = {"breakfast": [], "lunch": [], "dinner": [], "snack": [], "unassigned": []}
    totals = {"calories": 0.0, "protein": 0.0, "carbs": 0.0, "fats": 0.0, "fiber": 0.0, "sugar": 0.0}

    async for doc in cursor:
        doc.pop("_id", None)
        mt = doc.get("meal_type") or "unassigned"
        if mt not in meals:
            mt = "unassigned"
        meals[mt].append(doc)
        n = doc.get("nutrition", {}) or {}
        for k in totals:
            totals[k] += float(n.get(k, 0) or 0)

    # Daily goals (static, Apple-health-like defaults)
    goals = {"calories": 2000, "protein": 120, "carbs": 250, "fats": 70, "fiber": 30, "sugar": 50}

    return {
        "date": day.date().isoformat(),
        "meals": meals,
        "totals": totals,
        "goals": goals,
    }


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
