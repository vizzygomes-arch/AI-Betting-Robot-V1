from datetime import datetime, timezone
from pathlib import Path
import json, os
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE = Path(__file__).resolve().parent
DATA = BASE / "data"
DATA.mkdir(exist_ok=True)
STATE_FILE = DATA / "state.json"

STARTING_BANKROLL = float(os.getenv("STARTING_BANKROLL", "50"))
RISK_PER_BET = float(os.getenv("RISK_PER_BET", "0.01"))
DAILY_LOSS_LIMIT = float(os.getenv("DAILY_LOSS_LIMIT", "0.03"))
LIVE_BETTING_ENABLED = os.getenv("LIVE_BETTING_ENABLED", "false").lower() == "true"

def load_state():
    if STATE_FILE.exists():
        return json.loads(STATE_FILE.read_text())
    state = {"bankroll": STARTING_BANKROLL, "tracked_bets": [], "created_at": datetime.now(timezone.utc).isoformat()}
    save_state(state)
    return state

def save_state(state):
    STATE_FILE.write_text(json.dumps(state, indent=2))

app = FastAPI(title="AI Betting Robot V1", version="1.0.0")
app.mount("/static", StaticFiles(directory=BASE / "static"), name="static")

class TrackedBet(BaseModel):
    sport: str = Field(min_length=2, max_length=40)
    event: str = Field(min_length=3, max_length=120)
    selection: str = Field(min_length=1, max_length=100)
    odds_decimal: float = Field(gt=1.0, le=1000)
    stake: float = Field(gt=0, le=50)
    status: str = Field(default="pending", pattern="^(pending|won|lost|void)$")

@app.get("/")
def home():
    return FileResponse(BASE / "static" / "index.html")

@app.get("/api/status")
def status():
    s = load_state()
    bankroll = float(s["bankroll"])
    return {
        "mode": "REAL_READY",
        "live_betting_enabled": LIVE_BETTING_ENABLED,
        "platform": "BetMGM",
        "bankroll": round(bankroll, 2),
        "risk_per_bet": RISK_PER_BET,
        "max_risk_amount": round(bankroll * RISK_PER_BET, 2),
        "daily_loss_limit_amount": round(bankroll * DAILY_LOSS_LIMIT, 2),
        "tracked_bets": len(s["tracked_bets"]),
        "server_time": datetime.now(timezone.utc).isoformat(),
        "data_status": "No live odds provider connected"
    }

@app.get("/api/scan")
def scan():
    # Intentionally no fabricated live fixtures. Connect a licensed data provider here.
    return {
        "items": [],
        "message": "Scanner pronto. Nenhum feed de odds ao vivo está ligado; não são apresentados jogos ou odds inventados.",
        "supported_sports": ["American Football", "Basketball", "Soccer", "Tennis", "MMA/UFC", "Hockey", "Baseball"]
    }

@app.get("/api/bets")
def bets():
    return {"items": load_state()["tracked_bets"]}

@app.post("/api/bets")
def add_bet(bet: TrackedBet):
    s = load_state()
    cap = float(s["bankroll"]) * RISK_PER_BET
    if bet.stake > cap:
        raise HTTPException(status_code=400, detail=f"Stake acima do limite configurado de ${cap:.2f}.")
    item = bet.model_dump()
    item["id"] = len(s["tracked_bets"]) + 1
    item["created_at"] = datetime.now(timezone.utc).isoformat()
    item["note"] = "Registo de acompanhamento apenas; nenhuma aposta foi enviada à BetMGM."
    s["tracked_bets"].append(item)
    save_state(s)
    return {"saved": True, "item": item}

@app.get("/api/health")
def health():
    return {"ok": True}

@app.get("/api/safety")
def safety():
    return {
        "actual_wagering": "disabled",
        "reason": "No verified official BetMGM wagering API or authorized integration configured.",
        "live_betting_enabled": LIVE_BETTING_ENABLED,
        "manual_tracking": "enabled",
        "risk_controls": {
            "per_bet_max_percent": RISK_PER_BET * 100,
            "daily_loss_limit_percent": DAILY_LOSS_LIMIT * 100
        }
    }
