-- ROYAL ADVENTURE — Pretest (dihasilkan otomatis oleh app/scripts/export_pretest_sql.py)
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

insert into public.quizzes (id, kind, title, lesson_id, level_no, question_count, time_limit_seconds, pass_score) values
  ('pretest', 'pretest', 'Pretest: Mengenal Pola Bilangan Persegi', null, null, 10, 900, 0)
on conflict (id) do update set kind = excluded.kind, title = excluded.title, lesson_id = excluded.lesson_id, level_no = excluded.level_no, question_count = excluded.question_count, time_limit_seconds = excluded.time_limit_seconds, pass_score = excluded.pass_score;

insert into public.quiz_questions (id, quiz_id, position, qtype, difficulty, prompt, data, answer, hint, explanation, ask_reason, literacy_focus, points) values
  ('pre-1', 'pretest', 1, 'mc', 1, 'Perhatikan urutan bilangan berikut:

1, 4, 9, 16, ...

Bilangan selanjutnya adalah ....', '{"options": [{"id": "a", "label": "20"}, {"id": "b", "label": "24"}, {"id": "c", "label": "25"}, {"id": "d", "label": "30"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-2', 'pretest', 2, 'mc', 1, 'Urutan bilangan 4, 9, 16, 25, ... memiliki pola tertentu. Bilangan berikutnya adalah ....', '{"options": [{"id": "a", "label": "30"}, {"id": "b", "label": "32"}, {"id": "c", "label": "35"}, {"id": "d", "label": "36"}]}'::jsonb, '"d"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-3', 'pretest', 3, 'mc', 1, 'Hasil dari 5 × 5 adalah ....', '{"options": [{"id": "a", "label": "10"}, {"id": "b", "label": "20"}, {"id": "c", "label": "25"}, {"id": "d", "label": "30"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-4', 'pretest', 4, 'mc', 1, 'Bilangan persegi pertama adalah 1. Bilangan persegi kedua adalah 4, dan bilangan persegi ketiga adalah ....', '{"options": [{"id": "a", "label": "6"}, {"id": "b", "label": "8"}, {"id": "c", "label": "9"}, {"id": "d", "label": "12"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-5', 'pretest', 5, 'mc', 1, 'Sebuah susunan benda berbentuk persegi memiliki 4 baris dan setiap baris terdiri atas 4 benda. Jumlah seluruh benda tersebut adalah ....', '{"options": [{"id": "a", "label": "8"}, {"id": "b", "label": "12"}, {"id": "c", "label": "16"}, {"id": "d", "label": "20"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-6', 'pretest', 6, 'mc', 1, 'Di antara urutan bilangan berikut, manakah yang merupakan pola bilangan persegi?', '{"options": [{"id": "a", "label": "2, 4, 6, 8, 10"}, {"id": "b", "label": "1, 4, 9, 16, 25"}, {"id": "c", "label": "3, 6, 9, 12, 15"}, {"id": "d", "label": "5, 10, 15, 20, 25"}]}'::jsonb, '"b"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-7', 'pretest', 7, 'mc', 1, 'Jika bilangan persegi ketiga adalah 9 dan bilangan persegi keempat adalah 16, selisih kedua bilangan tersebut adalah ....', '{"options": [{"id": "a", "label": "5"}, {"id": "b", "label": "6"}, {"id": "c", "label": "7"}, {"id": "d", "label": "8"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-8', 'pretest', 8, 'mc', 1, 'Rumus untuk menentukan bilangan persegi ke-n adalah ....', '{"options": [{"id": "a", "label": "Uₙ = n + 2"}, {"id": "b", "label": "Uₙ = 2n"}, {"id": "c", "label": "Uₙ = n × n"}, {"id": "d", "label": "Uₙ = n + n"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-9', 'pretest', 9, 'mc', 1, 'Berdasarkan pola bilangan persegi, nilai suku keenam adalah ....', '{"options": [{"id": "a", "label": "25"}, {"id": "b", "label": "30"}, {"id": "c", "label": "36"}, {"id": "d", "label": "42"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10),
  ('pre-10', 'pretest', 10, 'mc', 1, 'Sebuah taman akan ditanami bunga dengan susunan berbentuk persegi. Jika terdapat 64 bunga dan setiap baris memiliki jumlah bunga yang sama dengan jumlah baris, banyak bunga pada setiap baris adalah ....', '{"options": [{"id": "a", "label": "6"}, {"id": "b", "label": "7"}, {"id": "c", "label": "8"}, {"id": "d", "label": "9"}]}'::jsonb, '"c"'::jsonb, null, '[]'::jsonb, false, null, 10)
on conflict (id) do update set quiz_id = excluded.quiz_id, position = excluded.position, qtype = excluded.qtype, difficulty = excluded.difficulty, prompt = excluded.prompt, data = excluded.data, answer = excluded.answer, hint = excluded.hint, explanation = excluded.explanation, ask_reason = excluded.ask_reason, literacy_focus = excluded.literacy_focus, points = excluded.points;

commit;
