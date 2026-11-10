-- The Quiz game: plays every question type (typed answers, pick all that apply) in plain
-- HTML. A new enum value needs its own migration.
alter type public.game_template add value 'quiz';
