"""Konfigurasi dari environment variable (lihat backend/.env.example)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


class ConfigError(RuntimeError):
    pass


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str
    student_password_secret: str
    student_email_domain: str
    admin_api_key: str
    cors_origins: tuple[str, ...]
    final_question_count: int
    final_time_limit_seconds: int
    # Tutor AI — kunci hanya di server, tidak pernah dikirim ke browser.
    # AI_PROVIDER: "openrouter" (model gratis, tanpa saldo) atau "deepseek" (API resmi, memotong saldo).
    ai_provider: str = "openrouter"
    openrouter_api_key: str = ""
    openrouter_model: str = "google/gemma-4-31b-it:free"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    deepseek_api_key: str = ""
    deepseek_model: str = "deepseek-flash"
    deepseek_base_url: str = "https://api.deepseek.com"

    @property
    def tutor(self) -> dict:
        """Penyedia AI yang aktif: name, label, api_key, model, base_url."""
        if self.ai_provider == "deepseek":
            return {"name": "deepseek", "label": "DeepSeek", "key_var": "DEEPSEEK_API_KEY",
                    "api_key": self.deepseek_api_key, "model": self.deepseek_model, "base_url": self.deepseek_base_url}
        return {"name": "openrouter", "label": "OpenRouter", "key_var": "OPENROUTER_API_KEY",
                "api_key": self.openrouter_api_key, "model": self.openrouter_model, "base_url": self.openrouter_base_url}

    def require_supabase(self) -> None:
        missing = [name for name, val in (
            ("SUPABASE_URL", self.supabase_url),
            ("SUPABASE_ANON_KEY", self.supabase_anon_key),
            ("SUPABASE_SERVICE_ROLE_KEY", self.supabase_service_role_key),
            ("STUDENT_PASSWORD_SECRET", self.student_password_secret),
        ) if not val]
        if missing:
            raise ConfigError("Konfigurasi belum lengkap: " + ", ".join(missing) + ". Lihat backend/.env.example.")
        if len(self.student_password_secret) < 32:
            raise ConfigError("STUDENT_PASSWORD_SECRET minimal 32 karakter.")


def _provider() -> str:
    """AI_PROVIDER eksplisit menang; jika kosong: deepseek bila hanya kunci DeepSeek yang diisi, selain itu openrouter."""
    explicit = os.getenv("AI_PROVIDER", "").strip().lower()
    if explicit in ("openrouter", "deepseek"):
        return explicit
    if os.getenv("DEEPSEEK_API_KEY", "").strip() and not os.getenv("OPENROUTER_API_KEY", "").strip():
        return "deepseek"
    return "openrouter"


@lru_cache
def get_settings() -> Settings:
    origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,capacitor://localhost,http://localhost")
    return Settings(
        supabase_url=os.getenv("SUPABASE_URL", "").rstrip("/"),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", ""),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", ""),
        student_password_secret=os.getenv("STUDENT_PASSWORD_SECRET", ""),
        student_email_domain=os.getenv("STUDENT_EMAIL_DOMAIN", "students.royal-adventure.app"),
        admin_api_key=os.getenv("ADMIN_API_KEY", ""),
        cors_origins=tuple(o.strip() for o in origins.split(",") if o.strip()),
        final_question_count=int(os.getenv("FINAL_QUESTION_COUNT", "0") or "0"),
        final_time_limit_seconds=int(os.getenv("FINAL_TIME_LIMIT_SECONDS", "0") or "0"),
        ai_provider=_provider(),
        openrouter_api_key=os.getenv("OPENROUTER_API_KEY", "").strip(),
        openrouter_model=os.getenv("OPENROUTER_MODEL", "").strip() or "google/gemma-4-31b-it:free",
        openrouter_base_url=(os.getenv("OPENROUTER_BASE_URL", "").strip() or "https://openrouter.ai/api/v1").rstrip("/"),
        deepseek_api_key=os.getenv("DEEPSEEK_API_KEY", "").strip(),
        deepseek_model=os.getenv("DEEPSEEK_MODEL", "").strip() or "deepseek-flash",
        deepseek_base_url=(os.getenv("DEEPSEEK_BASE_URL", "").strip() or "https://api.deepseek.com").rstrip("/"),
    )
