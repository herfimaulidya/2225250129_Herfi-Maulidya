"""Menghasilkan supabase/migrations/0003_pretest.sql.

Jalankan dari folder backend:  python -m app.scripts.export_pretest_sql
"""

from pathlib import Path

from ..content.pretest import PRETEST_QUESTIONS, PRETEST_QUIZ
from .export_seed_sql import upsert

OUT = Path(__file__).resolve().parents[3] / "supabase" / "migrations" / "0003_pretest.sql"

HEAD = """-- ROYAL ADVENTURE — Pretest (dihasilkan otomatis oleh app/scripts/export_pretest_sql.py)
-- Menjalankan file ini MENGAKTIFKAN pretest wajib untuk semua siswa. Aman dijalankan ulang.
-- Data dan progres siswa yang sudah ada tidak berubah.

begin;

alter table public.quizzes drop constraint if exists quizzes_kind_check;
alter table public.quizzes add constraint quizzes_kind_check
  check (kind in ('lesson', 'training', 'final', 'pretest'));

alter table public.activity_sessions drop constraint if exists activity_sessions_kind_check;
alter table public.activity_sessions add constraint activity_sessions_kind_check
  check (kind in ('lesson', 'training', 'game', 'final', 'pretest'));

-- Satu siswa hanya boleh punya satu pretest.
create unique index if not exists activity_sessions_one_pretest
  on public.activity_sessions (user_id) where kind = 'pretest';

"""


def build() -> str:
    quiz = upsert("quizzes", [PRETEST_QUIZ], ["id", "kind", "title", "lesson_id", "level_no", "question_count",
                                              "time_limit_seconds", "pass_score"])
    soal = upsert("quiz_questions", PRETEST_QUESTIONS,
                  ["id", "quiz_id", "position", "qtype", "difficulty", "prompt", "data", "answer", "hint",
                   "explanation", "ask_reason", "literacy_focus", "points"],
                  json_cols=("data", "answer", "explanation"))
    return HEAD + quiz + "\n" + soal + "\ncommit;\n"


if __name__ == "__main__":
    OUT.write_text(build(), encoding="utf-8")
    print(f"Ditulis: {OUT}")
