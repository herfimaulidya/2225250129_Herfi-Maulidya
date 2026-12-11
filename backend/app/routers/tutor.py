"""Endpoint Tutor AI (OpenRouter gratis / DeepSeek): siswa bertanya, karakter putri menjawab sebagai tutor pola bilangan persegi."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .. import tutor as tutor_ai
from ..config import get_settings
from ..deps import get_current_user, get_engine, tutor_limiter
from ..engine import Engine, EngineError

router = APIRouter(prefix="/api/tutor", tags=["tutor"])

Companion = Literal["seraphina", "rosalind", "lumina", "marina"]
Topic = Literal["princess-castle", "enchanted-garden", "magic-library", "royal-challenge-palace",
                "math-lab", "training", "games"]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class ChatBody(BaseModel):
    # Riwayat percakapan dikirim dari perangkat siswa; hanya beberapa pesan terakhir yang dipakai.
    messages: list[ChatMessage] = Field(..., min_length=1, max_length=40)
    companion: Companion = "seraphina"
    topic: Topic | None = None


def get_tutor_transport():
    """Bisa diganti di pengujian (httpx.MockTransport) agar tidak memanggil DeepSeek sungguhan."""
    return None


@router.get("/status")
def status(_: dict = Depends(get_current_user)):
    p = get_settings().tutor
    return {"configured": bool(p["api_key"]), "provider": p["name"], "model": p["model"], "key_var": p["key_var"]}


@router.post("/chat")
def chat(body: ChatBody, user: dict = Depends(get_current_user), transport=Depends(get_tutor_transport),
         engine: Engine = Depends(get_engine)):
    try:
        engine.require_pretest(user["id"])  # tutor tidak boleh membantu mengerjakan pretest
    except EngineError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    history = [m.model_dump() for m in body.messages][-12:]
    if history[-1]["role"] != "user":
        raise HTTPException(422, "Pesan terakhir harus berasal dari siswa.")
    # Riwayat harus diawali pesan siswa agar urutan percakapan valid.
    while history and history[0]["role"] != "user":
        history.pop(0)
    tutor_limiter.check(user["id"])
    try:
        reply = tutor_ai.chat(get_settings(), history, body.companion, body.topic,
                              user.get("full_name"), transport=transport)
    except tutor_ai.TutorError as exc:
        raise HTTPException(exc.status, exc.message) from exc
    return {"reply": reply, "companion": body.companion}
