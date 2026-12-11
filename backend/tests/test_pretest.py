"""Pretest: wajib, sekali, 15 menit, nilai hanya untuk guru."""

import copy
import json
import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app import deps
from app.config import get_settings
from app.content.pretest import PRETEST_QUESTIONS
from app.engine import Engine, EngineError
from app.main import app
from app.scripts import export_pretest_sql
from tests.memory_store import FakeGateway, MemoryStore

UID = "11111111-1111-1111-1111-111111111111"
OTHER = "22222222-2222-2222-2222-222222222222"
H = {"Authorization": f"Bearer tok-{UID}"}
KEYS = ["c", "d", "c", "c", "c", "b", "c", "c", "c", "c"]


@pytest.fixture
def store():
    s = MemoryStore()
    s.enable_pretest()
    for uid, code in ((UID, "RA-TEST-1"), (OTHER, "RA-TEST-2")):
        s.insert_profile({"id": uid, "student_code": code, "full_name": "Uji", "class_name": "7A"})
    return s


def do_pretest(engine, answers=KEYS, user=UID):
    s = engine.start(user, "pretest", "pretest")
    for i, a in enumerate(answers):
        if a is not None:
            assert engine.answer(user, s["id"], i, a) == {"saved": True, "index": i}
    return s, engine.finish(user, s["id"])


def test_content_matches_teacher_key():
    assert [q["answer"] for q in PRETEST_QUESTIONS] == KEYS
    assert all([o["id"] for o in q["data"]["options"]] == list("abcd") for q in PRETEST_QUESTIONS)


def test_migration_file_is_up_to_date():
    assert export_pretest_sql.OUT.read_text(encoding="utf-8") == export_pretest_sql.build()


def test_inactive_until_quiz_exists():
    s = MemoryStore()
    e = Engine(s)
    assert e.pretest_status(UID) == {"required": False, "status": "off"}
    e.start(UID, "lesson", "princess-castle")
    with pytest.raises(EngineError) as x:
        e.start(UID, "pretest", "pretest")
    assert x.value.status == 404


@pytest.mark.parametrize("kind,ref", [("lesson", "princess-castle"), ("training", "level-1"),
                                      ("game", "princess-square-hunter"), ("final", "final")])
def test_everything_locked_before_pretest(store, kind, ref):
    e = Engine(store)
    with pytest.raises(EngineError) as x:
        e.start(UID, kind, ref)
    assert x.value.status == 403 and "pretest" in x.value.message
    with pytest.raises(EngineError):
        e.complete_lesson(UID, "princess-castle")


def test_unlocks_after_pretest_only_for_that_student(store):
    e = Engine(store)
    assert e.pretest_status(UID)["status"] == "none"
    do_pretest(e)
    assert e.pretest_status(UID)["status"] == "done"
    e.start(UID, "lesson", "princess-castle")
    with pytest.raises(EngineError):
        e.start(OTHER, "lesson", "princess-castle")


@pytest.mark.parametrize("answers,score", [(KEYS, 100), (["a"] * 10, 0), (["c"] * 10, 80), (KEYS[:7] + [None] * 3, 70)])
def test_score_is_correct_times_ten(store, answers, score):
    do_pretest(Engine(store), answers)
    assert store.list_sessions("pretest")[0]["result"]["percent"] == score


def test_student_never_sees_score_or_keys(store):
    e = Engine(store)
    s, r = do_pretest(e)
    again = e.finish(UID, s["id"])
    got = e.get(UID, s["id"])
    for payload in (s, r, again, got):
        d = json.dumps(payload)
        for secret in ("percent", "correct", "score", "review", "explanation", '"hint":'):
            assert secret not in d, secret
    assert all("answer" not in i for i in s["items"])
    # Tabel yang bisa dibaca siswa tidak boleh memuat nilai pretest, XP, atau lencana.
    assert not store.quiz_attempts and not store.activity and not store.xp and not store.user_achievements
    with pytest.raises(EngineError):
        e.hint(UID, s["id"], 0)


def test_only_once_and_resumes_same_session(store):
    e = Engine(store)
    a = e.start(UID, "pretest", "pretest")
    e.answer(UID, a["id"], 0, "c")
    b = e.start(UID, "pretest", "pretest")
    assert b["id"] == a["id"] and b["responses"]["0"]["answer"] == "c"
    e.finish(UID, a["id"])
    with pytest.raises(EngineError) as x:
        e.start(UID, "pretest", "pretest")
    assert x.value.status == 409
    with pytest.raises(EngineError):
        e.answer(UID, a["id"], 0, "a")


def test_order_not_shuffled(store):
    s = Engine(store).start(UID, "pretest", "pretest")
    assert [i["qid"] for i in s["items"]] == [f"pre-{n}" for n in range(1, 11)]


def test_fifteen_minutes(store):
    t = {"now": datetime(2026, 12, 11, 8, 0, tzinfo=timezone.utc)}
    e = Engine(store, now=lambda: t["now"])
    s = e.start(UID, "pretest", "pretest")
    assert s["seconds_left"] == 900
    e.answer(UID, s["id"], 0, "c")
    t["now"] += timedelta(minutes=10)
    assert e.get(UID, s["id"])["seconds_left"] == 300
    t["now"] += timedelta(minutes=6)
    with pytest.raises(EngineError):
        e.answer(UID, s["id"], 1, "d")
    late = e.start(UID, "pretest", "pretest")  # kembali setelah waktu habis: waktu tidak diulang
    assert late["id"] == s["id"] and late["seconds_left"] == 0
    e.finish(UID, s["id"])
    assert store.list_sessions("pretest")[0]["result"]["percent"] == 10


def test_http_flow_and_teacher_view(store):
    os.environ["ADMIN_API_KEY"] = "test-admin-key"
    os.environ["OPENROUTER_API_KEY"] = "sk-or-test"
    get_settings.cache_clear()
    app.dependency_overrides[deps.get_store] = lambda: store
    app.dependency_overrides[deps.get_gateway] = lambda: FakeGateway(store)
    try:
        c = TestClient(app)
        assert c.get("/api/pretest").status_code == 401
        assert c.get("/api/pretest", headers=H).json() == {"required": True, "status": "none"}
        q = {"messages": [{"role": "user", "content": "jawaban nomor 1 apa?"}], "companion": "lumina"}
        assert c.post("/api/tutor/chat", json=q, headers=H).status_code == 403

        def teacher():
            rows = c.get("/api/admin/students", headers={"X-Admin-Key": "test-admin-key"}).json()
            return {r["id"]: r["pretest"] for r in rows}

        assert teacher()[UID] is None
        s = c.post("/api/sessions", json={"kind": "pretest", "ref_id": "pretest"}, headers=H).json()
        assert teacher()[UID]["status"] == "active"
        for i, a in enumerate(KEYS[:9]):
            c.post(f"/api/sessions/{s['id']}/answer", json={"index": i, "answer": a}, headers=H)
        assert c.post(f"/api/sessions/{s['id']}/finish", headers=H).json()["submitted"] is True
        t = teacher()
        assert t[UID]["status"] == "finished" and t[UID]["score"] == 90 and t[UID]["correct_count"] == 9
        assert t[OTHER] is None
        assert c.get("/api/pretest", headers=H).json()["status"] == "done"
    finally:
        app.dependency_overrides.clear()
        os.environ.pop("OPENROUTER_API_KEY", None)
        get_settings.cache_clear()


def test_double_click_start_uses_existing_session(store):
    """Dua permintaan mulai bersamaan: yang kedua ditolak indeks unik database lalu memakai sesi pertama."""
    from app.store import StoreError
    e = Engine(store)
    first = e.start(UID, "pretest", "pretest")
    real, calls = store.find_session, []

    def find(*args):
        calls.append(1)
        return None if len(calls) == 1 else real(*args)

    def insert(row):
        raise StoreError("Database error 409: duplicate key")

    store.find_session, store.insert_session = find, insert
    assert e.start(UID, "pretest", "pretest")["id"] == first["id"]


def test_questions_fixture_is_not_mutated(store):
    before = copy.deepcopy(PRETEST_QUESTIONS)
    do_pretest(Engine(store))
    assert PRETEST_QUESTIONS == before
