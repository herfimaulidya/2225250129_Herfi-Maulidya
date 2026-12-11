"""Soal pretest (kemampuan awal siswa). Urutan soal dan pilihan jawaban SENGAJA tidak diacak.

Dipasang ke Supabase lewat supabase/migrations/0003_pretest.sql. Selama kuis "pretest" belum ada di
database, kewajiban pretest tidak aktif.
"""

PRETEST_QUIZ = {"id": "pretest", "kind": "pretest", "title": "Pretest: Mengenal Pola Bilangan Persegi",
                "lesson_id": None, "level_no": None, "question_count": 10, "time_limit_seconds": 900, "pass_score": 0}

_SOAL = [
    ("Perhatikan urutan bilangan berikut:\n\n1, 4, 9, 16, ...\n\nBilangan selanjutnya adalah ....",
     ["20", "24", "25", "30"], "c"),
    ("Urutan bilangan 4, 9, 16, 25, ... memiliki pola tertentu. Bilangan berikutnya adalah ....",
     ["30", "32", "35", "36"], "d"),
    ("Hasil dari 5 × 5 adalah ....", ["10", "20", "25", "30"], "c"),
    ("Bilangan persegi pertama adalah 1. Bilangan persegi kedua adalah 4, dan bilangan persegi ketiga adalah ....",
     ["6", "8", "9", "12"], "c"),
    ("Sebuah susunan benda berbentuk persegi memiliki 4 baris dan setiap baris terdiri atas 4 benda. "
     "Jumlah seluruh benda tersebut adalah ....", ["8", "12", "16", "20"], "c"),
    ("Di antara urutan bilangan berikut, manakah yang merupakan pola bilangan persegi?",
     ["2, 4, 6, 8, 10", "1, 4, 9, 16, 25", "3, 6, 9, 12, 15", "5, 10, 15, 20, 25"], "b"),
    ("Jika bilangan persegi ketiga adalah 9 dan bilangan persegi keempat adalah 16, "
     "selisih kedua bilangan tersebut adalah ....", ["5", "6", "7", "8"], "c"),
    ("Rumus untuk menentukan bilangan persegi ke-n adalah ....",
     ["Uₙ = n + 2", "Uₙ = 2n", "Uₙ = n × n", "Uₙ = n + n"], "c"),
    ("Berdasarkan pola bilangan persegi, nilai suku keenam adalah ....", ["25", "30", "36", "42"], "c"),
    ("Sebuah taman akan ditanami bunga dengan susunan berbentuk persegi. Jika terdapat 64 bunga dan setiap baris "
     "memiliki jumlah bunga yang sama dengan jumlah baris, banyak bunga pada setiap baris adalah ....",
     ["6", "7", "8", "9"], "c"),
]

PRETEST_QUESTIONS = [
    {"id": f"pre-{n}", "quiz_id": "pretest", "position": n, "qtype": "mc", "difficulty": 1, "prompt": prompt,
     "data": {"options": [{"id": i, "label": label} for i, label in zip("abcd", options)]},
     "answer": key, "hint": None, "explanation": [], "ask_reason": False, "literacy_focus": None, "points": 10}
    for n, (prompt, options, key) in enumerate(_SOAL, start=1)
]
