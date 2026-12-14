-- Behavior tests for the database. Run after stub_auth.sql and every migration (see scripts/test-db.sh).
-- Each check raises an exception on failure, which stops the run with a non-zero exit code.

create function pg_temp.act_as(who uuid) returns void language plpgsql as $$
begin
  perform set_config('request.uid', who::text, false);
end $$;

-- Passes only if running `sql` raises an error that contains `fragment`.
create function pg_temp.expect_error(sql text, fragment text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if position(lower(fragment) in lower(sqlerrm)) = 0 then
      raise exception 'expected an error containing "%", got "%" for: %', fragment, sqlerrm, sql;
    end if;
    return;
  end;
  raise exception 'expected an error containing "%" but nothing failed for: %', fragment, sql;
end $$;

-- Fixed ids so the checks can refer to people and objects.
\set teacher '''11111111-1111-1111-1111-111111111111'''
\set ana '''22222222-2222-2222-2222-222222222222'''
\set ben '''33333333-3333-3333-3333-333333333333'''
\set klass '''c0000000-0000-0000-0000-000000000001'''
\set content '''c1000000-0000-0000-0000-000000000001'''
\set timed '''9a000000-0000-0000-0000-000000000001'''
\set untimed '''9a000000-0000-0000-0000-000000000002'''
\set reef '''9a000000-0000-0000-0000-000000000003'''

-- Setup (as the database owner) ----------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  (:teacher, 't@test', '{"full_name":"Tina Teacher"}'),
  (:ana, 'a@test', '{"full_name":"Ana Perez"}'),
  (:ben, 'b@test', '{"full_name":"Ben"}');
update public.profiles set role = 'teacher' where id = :teacher;
update public.profiles set role = 'student' where id in (:ana, :ben);

insert into public.classes (id, teacher_id, name, grade_level, leaderboard_enabled)
  values (:klass, :teacher, 'Room 5', 3, false);
insert into public.class_members (class_id, student_id) values (:klass, :ana), (:klass, :ben);
insert into public.game_content (id, teacher_id, title, question_set) values (:content, :teacher, 'Quiz',
  '{"version":1,"title":"Quiz","gradeLevel":3,"questions":[
    {"id":"q1","prompt":"a","choices":["True","False"],"answerIndex":0},
    {"id":"q2","prompt":"b","choices":["True","False"],"answerIndex":1},
    {"id":"q3","prompt":"c","choices":["x","y","z"],"answerIndex":2}]}');
insert into public.game_instances (id, class_id, content_id, template, title, speed_bonus, time_limit_seconds)
  values (:timed, :klass, :content, 'boat-race', 'Timed', true, 10);
insert into public.game_instances (id, class_id, content_id, template, title)
  values (:untimed, :klass, :content, 'fish-catch', 'Untimed');
insert into public.game_instances (id, class_id, content_id, template, title, lives, endless)
  values (:reef, :klass, :content, 'reef-runner', 'Reef', 2, true);

-- Templates and seed data ------------------------------------------------------------------
do $$ begin
  assert enum_range(null::public.game_template)::text = '{target-shoot,fish-catch,boat-race,reef-runner,quiz,bubble-pop,pearl-drop,angler-light,reef-defense,puffer-launch}',
    'game_template values changed: ' || enum_range(null::public.game_template)::text;
  assert (select count(*) from public.question_bank) >= 500, 'question bank is not seeded';
  assert (select count(*) from public.question_bank where answer is not null and choices = '[]'::jsonb
    and answer_index is null) >= 50, 'the bank has typed-number questions';
  perform pg_temp.expect_error($q$ insert into public.question_bank (slug, grade_level, subject, topic, prompt, choices, answer_index, answer)
    values ('bad', 3, 'math', 't', 'p', '["a","b"]', 0, '5') $q$, 'question_bank_shape');
  assert not exists (
    select 1 from generate_series(3, 7) g(grade) cross join unnest(array['math','reading','science','social-studies']) s(subject)
    where (select count(*) from public.question_bank q where q.grade_level = g.grade and q.subject = s.subject) < 30
  ), 'a grade/subject has fewer than 30 bank questions';
end $$;

-- Question bank is private to teachers ----------------------------------------------------
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.question_bank) >= 500, 'teachers should read the bank';
  perform pg_temp.expect_error(
    $q$ insert into public.question_bank (slug, grade_level, subject, topic, prompt, choices, answer_index)
        values ('x', 3, 'math', 't', 'p', '["a","b"]', 0) $q$, 'permission denied');
end $$;
reset role;

select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.question_bank) = 0, 'students must not see the question bank (answer keys)';
end $$;
reset role;

set role anon;
do $$ begin
  perform pg_temp.expect_error('select count(*) from public.question_bank', 'permission denied');
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000001') $q$, 'permission denied');
end $$;
reset role;

-- Playing a timed speed-bonus game ----------------------------------------------------------
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  g record;
  s uuid;
  r record;
begin
  select * into g from public.get_game_for_play('9a000000-0000-0000-0000-000000000001');
  assert g.speed_bonus and g.time_limit_seconds = 10, 'game settings not returned';
  assert not (g.question_set::text like '%answerIndex%'), 'answer key leaked to the student';

  s := public.start_play('9a000000-0000-0000-0000-000000000001');
  select * into r from public.submit_answer(s, 'q1', 0, 0);
  assert r.is_correct and r.points = 1000, 'instant right answer should score 1000, got ' || r.points;
  select * into r from public.submit_answer(s, 'q2', 1, 5000);
  assert r.is_correct and r.points = 750, 'half-window answer should score 750, got ' || r.points;
  select * into r from public.submit_answer(s, 'q3', -1, 10000);
  assert not r.is_correct and r.recorded_index = -1 and r.points = 0, 'timeout should be a wrong 0-point answer';
  -- Answering again returns the first result and stores nothing new.
  select * into r from public.submit_answer(s, 'q1', 1, 0);
  assert r.is_correct and r.points = 1000, 'a repeat answer must return the original result';
  declare done public.play_sessions;
  begin
    done := public.finish_play(s);
    assert done.score = 2 and done.total = 3 and done.points = 1750, 'finish_play totals wrong: ' || done.score || '/' || done.total || ' ' || done.points;
  end;
end $$;

-- A slow answer is clamped to half points; a missing time counts as the slowest.
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000001');
  r record;
begin
  select * into r from public.submit_answer(s, 'q1', 0, 99999);
  assert r.points = 500, 'slow answer should clamp to 500, got ' || r.points;
  select * into r from public.submit_answer(s, 'q2', 1, null);
  assert r.points = 500, 'missing time should score 500, got ' || r.points;
end $$;

-- Untimed games: no timeouts, flat points; students cannot write results directly -------------
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000002');
  r record;
begin
  perform pg_temp.expect_error(format('select * from public.submit_answer(%L, ''q1'', -1, 0)', s), 'not in this question');
  perform pg_temp.expect_error(format('select * from public.submit_answer(%L, ''q3'', 7, 0)', s), 'not in this question');
  select * into r from public.submit_answer(s, 'q1', 0, 1);
  assert r.points = 1000, 'untimed correct answer should be a flat 1000';
  perform pg_temp.expect_error($q$ insert into public.play_sessions (game_instance_id, total) values ('9a000000-0000-0000-0000-000000000002', 1) $q$, 'permission denied');
end $$;

-- Practice plays: limited to their questions and hidden from rankings ------------------------
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000001', array['q1']);
  r record;
begin
  assert (select total from public.play_sessions where id = s) = 1, 'practice total should be 1';
  perform pg_temp.expect_error(format('select * from public.submit_answer(%L, ''q2'', 1, 0)', s), 'not in this practice round');
  select * into r from public.submit_answer(s, 'q1', 0, 0);
  perform public.finish_play(s);
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000001', array['nope']) $q$, 'game not found');
end $$;
reset role;

-- Leaderboard: opt-in, short names, ranked by points for speed-bonus games ---------------------
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$
declare s uuid := public.start_play('9a000000-0000-0000-0000-000000000001');
begin
  perform public.submit_answer(s, 'q1', 0, 9000);   -- 550 points
  perform public.submit_answer(s, 'q2', 1, 9000);   -- 550 points
  perform public.finish_play(s);                    -- Ben: 2/3 correct, 1100 points
  assert (select count(*) from public.class_leaderboard('9a000000-0000-0000-0000-000000000001')) = 0,
    'the leaderboard must be empty until the teacher turns it on';
end $$;
reset role;

update public.classes set leaderboard_enabled = true where id = :klass;

set role authenticated;
do $$
declare rows_found int; first_row record; second_row record;
begin
  select count(*) into rows_found from public.class_leaderboard('9a000000-0000-0000-0000-000000000001');
  assert rows_found = 2, 'two students should be ranked, practice plays excluded; got ' || rows_found;
  select * into first_row from public.class_leaderboard('9a000000-0000-0000-0000-000000000001') limit 1;
  select * into second_row from public.class_leaderboard('9a000000-0000-0000-0000-000000000001') offset 1 limit 1;
  assert first_row.student_name = 'Ana P.' and first_row.points = 1750, 'Ana should lead with 1750 points as "Ana P."';
  assert second_row.student_name = 'Ben' and second_row.is_me, 'Ben should be second and flagged as me';
end $$;
reset role;

-- Reef Runner: streak bonus, endless rounds, and lives -----------------------------------------
-- Answers: q1 -> 0, q2 -> 1, q3 -> 2. Each question is graded once per round (the 5th argument).
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  g record;
  s uuid;
  r record;
  done public.play_sessions;
begin
  select * into g from public.get_game_for_play('9a000000-0000-0000-0000-000000000003');
  assert g.lives = 2 and g.endless, 'lives and endless not returned';

  s := public.start_play('9a000000-0000-0000-0000-000000000003');
  -- Right answers in a row earn +500 for each one already in the streak, up to +2000.
  select * into r from public.submit_answer(s, 'q1', 0, null, 0);
  assert r.points = 1000, 'first right answer should score 1000, got ' || r.points;
  select * into r from public.submit_answer(s, 'q2', 1, null, 0);
  assert r.points = 1500, 'second in a row should score 1500, got ' || r.points;
  select * into r from public.submit_answer(s, 'q3', 2, null, 0);
  assert r.points = 2000, 'third in a row should score 2000, got ' || r.points;
  -- Endless: round 1 asks the same questions again; the streak carries on and caps at 3000.
  select * into r from public.submit_answer(s, 'q1', 0, null, 1);
  assert r.points = 2500, 'fourth in a row should score 2500, got ' || r.points;
  -- The fifth answer is a Big question: its 1000 counts double, then +2000 streak. Five in a row
  -- with lives on earns a shield.
  select * into r from public.submit_answer(s, 'q2', 1, null, 1);
  assert r.big and r.points = 4000, 'the fifth answer is a big question worth 4000, got ' || r.points;
  assert r.shield and not r.shielded, 'five in a row should earn a shield';
  select * into r from public.submit_answer(s, 'q3', 2, null, 1);
  assert not r.big and r.shield, 'only every fifth answer is big; the shield stays';
  assert r.points = 3000, 'the streak bonus should cap at +2000, got ' || r.points;
  -- A retry in the same round returns the original result.
  select * into r from public.submit_answer(s, 'q1', 1, null, 1);
  assert r.is_correct and r.recorded_index = 0 and r.points = 2500, 'a repeat answer must return the original result';
  -- A wrong answer scores 0 and resets the streak; the shield takes it, so no life is used.
  select * into r from public.submit_answer(s, 'q1', 1, null, 2);
  assert not r.is_correct and r.points = 0 and r.shielded and not r.shield, 'the shield should absorb a wrong answer';
  select * into r from public.submit_answer(s, 'q1', 1, null, 2);
  assert r.shielded, 'a retry returns the shielded result';
  select * into r from public.submit_answer(s, 'q2', 1, null, 2);
  assert r.points = 1000, 'the streak should reset after a wrong answer, got ' || r.points;
  perform public.submit_answer(s, 'q3', 0, null, 2);
  select * into r from public.submit_answer(s, 'q1', 1, null, 3);
  assert r.big and r.points = 0 and not r.shielded, 'a wrong big question scores 0 and uses a life';
  -- Two unshielded wrong answers used both lives: new answers are refused, retries still work.
  perform pg_temp.expect_error(format('select * from public.submit_answer(%L, ''q2'', 1, null, 3)', s), 'no lives left');
  select * into r from public.submit_answer(s, 'q3', 2, null, 2);
  assert r.recorded_index = 0, 'a retry must work after the lives run out';
  -- total grows past the question count when an endless play answers more than that.
  done := public.finish_play(s);
  assert done.score = 7 and done.total = 10 and done.points = 15000,
    'finish_play totals wrong: ' || done.score || '/' || done.total || ' ' || done.points;
end $$;

-- Lives, rounds, and the streak bonus are Reef Runner only.
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000002');
  r record;
begin
  perform pg_temp.expect_error(format('select * from public.submit_answer(%L, ''q1'', 0, null, 1)', s), 'round is not in this game');
  perform public.submit_answer(s, 'q1', 1, null);
  perform public.submit_answer(s, 'q2', 0, null);
  select * into r from public.submit_answer(s, 'q3', 2, null);
  assert r.is_correct and r.points = 1000, 'other templates have no lives or streak bonus, got ' || r.points;
  assert not r.shield and not r.big, 'no shield without lives';
end $$;
reset role;

-- Reef Runner leaderboards rank by points: Ben has the better percent, Ana the more points.
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000003');
  first_row record;
begin
  perform public.submit_answer(s, 'q1', 0, null, 0);
  perform public.submit_answer(s, 'q2', 1, null, 0);
  perform public.submit_answer(s, 'q3', 2, null, 0);
  perform public.finish_play(s);                    -- Ben: 3/3 correct, 4500 points
  select * into first_row from public.class_leaderboard('9a000000-0000-0000-0000-000000000003') limit 1;
  assert first_row.student_name = 'Ana P.' and first_row.points = 15000, 'Ana should lead the Reef Runner board on points';
end $$;
reset role;

do $$ begin
  perform pg_temp.expect_error(
    $q$ insert into public.game_instances (class_id, content_id, template, title, endless)
        values ('c0000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'reef-runner', 'x', true) $q$,
    'endless_needs_lives');
end $$;

-- Goals (game-design §9): settings, who can change them, and who meets them ---------------------
-- The quiz has 3 questions (q1 -> 0, q2 -> 1, q3 -> 2).
\set goal '''9a000000-0000-0000-0000-000000000004'''
\set finish '''9a000000-0000-0000-0000-000000000005'''
insert into public.game_instances (id, class_id, content_id, template, title, goal_percent)
  values (:goal, :klass, :content, 'fish-catch', 'Goal 60%', 60);
insert into public.game_instances (id, class_id, content_id, template, title, lives)
  values (:finish, :klass, :content, 'reef-runner', 'Finish goal', 1);
do $$ begin
  -- Defaults: finish the game, a 50% finish share, and a 2-round endless star target.
  assert (select goal_percent is null and goal_finish_percent = 50 and endless_star_rounds = 2
          from public.game_instances where id = '9a000000-0000-0000-0000-000000000005'),
    'goal defaults are wrong';
  perform pg_temp.expect_error($q$ update public.game_instances set goal_percent = 0 where id = '9a000000-0000-0000-0000-000000000004' $q$, 'goal_percent');
  perform pg_temp.expect_error($q$ update public.game_instances set goal_percent = 101 where id = '9a000000-0000-0000-0000-000000000004' $q$, 'goal_percent');
  perform pg_temp.expect_error($q$ update public.game_instances set goal_finish_percent = 0 where id = '9a000000-0000-0000-0000-000000000004' $q$, 'goal_finish_percent');
  perform pg_temp.expect_error($q$ update public.game_instances set goal_finish_percent = null where id = '9a000000-0000-0000-0000-000000000004' $q$, 'goal_finish_percent');
  perform pg_temp.expect_error($q$ update public.game_instances set endless_star_rounds = 6 where id = '9a000000-0000-0000-0000-000000000004' $q$, 'endless_star_rounds');
  perform pg_temp.expect_error($q$ update public.game_instances set endless_star_rounds = 0 where id = '9a000000-0000-0000-0000-000000000004' $q$, 'endless_star_rounds');
end $$;

-- Ana: a perfect practice play (never counts), then a real play with 1 of 3 right (below 60%).
-- On the finish-goal game she runs out of her 1 life on the first question (1 of 3 answered).
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  s uuid;
begin
  s := public.start_play('9a000000-0000-0000-0000-000000000004', array['q1', 'q2', 'q3']);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  perform public.finish_play(s);
  s := public.start_play('9a000000-0000-0000-0000-000000000004');
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 0);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  s := public.start_play('9a000000-0000-0000-0000-000000000005');
  perform public.submit_answer(s, 'q1', 1);
  perform public.finish_play(s);

  -- Students can't change a goal (RLS lets only the teacher update games).
  update public.game_instances set goal_percent = 1, goal_finish_percent = 1
    where id in ('9a000000-0000-0000-0000-000000000004', '9a000000-0000-0000-0000-000000000005');
  -- A student sees only their own status.
  assert (select count(*) from public.game_goal_status('9a000000-0000-0000-0000-000000000004')) = 1,
    'a student must see only their own goal status';
  assert not (select goal_met from public.game_goal_status('9a000000-0000-0000-0000-000000000004')),
    'a practice play must never meet a goal';
  assert not (select goal_met from public.game_goal_status('9a000000-0000-0000-0000-000000000005')),
    'answering 1 of 3 must not meet a 50% finish share';
end $$;
reset role;
do $$ begin
  assert (select goal_percent = 60 from public.game_instances where id = '9a000000-0000-0000-0000-000000000004')
     and (select goal_finish_percent = 50 from public.game_instances where id = '9a000000-0000-0000-0000-000000000005'),
    'a student changed a goal';
end $$;

-- Ben: exactly 60% isn't possible with 3 questions, so 2 of 3 (66.7%) meets it. On the finish
-- game he answers q1 right and q2 wrong, running out of lives after 2 of 3: exactly 50%+ counts.
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$
declare
  s uuid;
begin
  s := public.start_play('9a000000-0000-0000-0000-000000000004');
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  s := public.start_play('9a000000-0000-0000-0000-000000000005');
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 0);
  perform public.finish_play(s);
  assert (select goal_met from public.game_goal_status('9a000000-0000-0000-0000-000000000004')),
    '2 of 3 right must meet a 60% goal';
  assert (select goal_met from public.game_goal_status('9a000000-0000-0000-0000-000000000005')),
    'answering 2 of 3 before running out of lives must meet a 50% finish share';
end $$;
reset role;

-- The teacher sees every student in the class, and a changed goal applies at once.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.game_goal_status('9a000000-0000-0000-0000-000000000004')) = 2,
    'the teacher must see both students';
  assert (select string_agg(p.display_name || '=' || g.goal_met, ',' order by p.display_name)
          from public.game_goal_status('9a000000-0000-0000-0000-000000000004') g
          join public.profiles p on p.id = g.student_id) = 'Ana Perez=false,Ben=true',
    'teacher goal status is wrong';
  update public.game_instances set goal_percent = 100 where id = '9a000000-0000-0000-0000-000000000004';
  assert not exists (select 1 from public.game_goal_status('9a000000-0000-0000-0000-000000000004') where goal_met),
    'raising the goal to 100% must apply to earlier plays';
  -- 1 of 3 answered meets a 25% finish share (exactly at ceil is enough).
  update public.game_instances set goal_finish_percent = 25 where id = '9a000000-0000-0000-0000-000000000005';
  assert (select bool_and(goal_met) from public.game_goal_status('9a000000-0000-0000-0000-000000000005')),
    'a lower finish share must count shorter plays';
end $$;
reset role;

-- Stars and coins (game-design §5, §6) --------------------------------------------------------
-- Earlier plays already have stars: Ana's endless Reef Runner play got 7 right with 3 questions and the
-- default 2-round target (6), so 3 stars; Ben's got 3 right, half the target, so 2 stars.
do $$ begin
  assert (select stars from public.play_sessions
          where game_instance_id = '9a000000-0000-0000-0000-000000000003' and student_id = '22222222-2222-2222-2222-222222222222'
            and practice_ids is null and completed_at is not null) = 3, 'endless stars for 7 right of a 6 target should be 3';
  assert (select stars from public.play_sessions
          where game_instance_id = '9a000000-0000-0000-0000-000000000003' and student_id = '33333333-3333-3333-3333-333333333333') = 2,
    'endless stars for 3 right of a 6 target should be 2';
  -- Practice plays get no stars.
  assert not exists (select 1 from public.play_sessions where practice_ids is not null and stars is not null),
    'practice plays must not get stars';
end $$;

\set coins '''9a000000-0000-0000-0000-000000000006'''
insert into public.game_instances (id, class_id, content_id, template, title)
  values (:coins, :klass, :content, 'target-shoot', 'Coins');

select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  game constant uuid := '9a000000-0000-0000-0000-000000000006';
  s uuid;
  first_play uuid;
  done public.play_sessions;
  r record;
  coins_here integer;
  balance_before integer := public.my_coin_balance();
begin
  -- 1st play: q1 right, q2 and q3 wrong. 1 of 3 is 0 stars, so 10 coins.
  s := public.start_play(game);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 0);
  perform public.submit_answer(s, 'q3', 0);
  done := public.finish_play(s);
  assert done.stars = 0, 'stars should be 0 for 1 of 3, got ' || done.stars;
  select * into r from public.play_rewards(s);
  assert r.stars = 0 and r.coins_awarded = 10 and r.previous_best_stars = 0,
    format('1st play rewards wrong: %s', r);
  first_play := s;

  -- finish_play again pays nothing more and reports the same rewards.
  perform public.finish_play(s);
  select * into r from public.play_rewards(s);
  assert r.coins_awarded = 10, 'a second finish_play must not pay again';
  assert (select count(*) from public.coin_ledger where session_id = s) = 1, 'a second finish_play wrote ledger rows';

  -- Replay with the same answers: nothing new.
  s := public.start_play(game);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 0);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  assert (select coins_awarded from public.play_rewards(s)) = 0, 'a replay with the same answers must pay 0';

  -- Practice the two missed questions, both right: practice pays nothing and gets no stars.
  s := public.start_play(game, array['q2', 'q3']);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  done := public.finish_play(s);
  assert done.stars is null, 'a practice play must not get stars';
  assert (select coins_awarded from public.play_rewards(s)) = 0, 'a practice play must pay 0';

  -- Replay that fixes the 2 missed: 20 for the questions, and 3 stars for the first time: 15.
  s := public.start_play(game);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  done := public.finish_play(s);
  select * into r from public.play_rewards(s);
  assert r.stars = 3 and r.previous_best_stars = 0 and r.coins_awarded = 35, format('fixing 2 rewards wrong: %s', r);
  assert (select sum(amount) from public.coin_ledger where session_id = s and reason = 'first_correct') = 20,
    'fixing 2 questions must pay 20';
  assert (select array_agg(star_level order by star_level) from public.coin_ledger
          where session_id = s and reason = 'star_milestone') = '{1,2,3}',
    'jumping to 3 stars must pay levels 1, 2, and 3';

  -- Star milestones and questions pay once: a perfect replay and a 1-star replay pay 0.
  s := public.start_play(game);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  perform public.finish_play(s);
  select * into r from public.play_rewards(s);
  assert r.coins_awarded = 0 and r.previous_best_stars = 3, format('perfect replay rewards wrong: %s', r);
  s := public.start_play(game);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  assert (select coins_awarded from public.play_rewards(s)) = 0, 'a lower star level must pay 0';
  assert (select stars from public.play_sessions where id = s) = 1, '2 of 3 right should be 1 star';

  -- Endless: 2 right is below half the 6-answer target (3), so 1 star.
  s := public.start_play('9a000000-0000-0000-0000-000000000003');
  perform public.submit_answer(s, 'q1', 0, null, 0);
  perform public.submit_answer(s, 'q2', 1, null, 0);
  perform public.submit_answer(s, 'q3', 0, null, 0);
  perform public.submit_answer(s, 'q1', 1, null, 1);
  done := public.finish_play(s);
  assert done.stars = 1, 'endless: 2 right of a 6 target should be 1 star, got ' || done.stars;

  -- Rewards for an earlier play don't change: previous best is from plays finished before it.
  select * into r from public.play_rewards(first_play);
  assert r.coins_awarded = 10 and r.previous_best_stars = 0, format('earlier play rewards changed: %s', r);

  select coalesce(sum(amount), 0) into coins_here from public.coin_ledger where game_id = game;
  assert coins_here = 45, 'this game should have paid 45 in all, got ' || coins_here;
  assert public.my_coin_balance() = balance_before + 45, 'the balance should grow by 45';

  -- Nobody writes the ledger directly.
  perform pg_temp.expect_error($q$ insert into public.coin_ledger (student_id, game_id, amount, reason, question_id)
    values ('22222222-2222-2222-2222-222222222222', '9a000000-0000-0000-0000-000000000006', 1000, 'first_correct', 'qx') $q$,
    'permission denied');
  perform pg_temp.expect_error($q$ update public.coin_ledger set amount = 1000 $q$, 'permission denied');
  perform pg_temp.expect_error($q$ delete from public.coin_ledger $q$, 'permission denied');
  -- play_rewards is only for your own plays.
  assert (select count(*) from public.play_rewards(
    (select id from public.play_sessions where student_id = '33333333-3333-3333-3333-333333333333' limit 1))) = 0,
    'a student must not read another student''s rewards';
end $$;
reset role;

-- Ben can't see Ana's coins; the teacher can.
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$ begin
  assert not exists (select 1 from public.coin_ledger where student_id = '22222222-2222-2222-2222-222222222222'),
    'a student must not read another student''s ledger';
  assert exists (select 1 from public.coin_ledger), 'a student should read their own ledger';
end $$;
reset role;
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert (select sum(amount) from public.coin_ledger
          where student_id = '22222222-2222-2222-2222-222222222222' and game_id = '9a000000-0000-0000-0000-000000000006') = 45,
    'the teacher should read their students'' ledger';
end $$;
reset role;

-- Deleting a game never takes coins away (game-design §13: nothing shrinks).
do $$
declare
  before integer := (select sum(amount) from public.coin_ledger where student_id = '22222222-2222-2222-2222-222222222222');
begin
  delete from public.game_instances where id = '9a000000-0000-0000-0000-000000000006';
  assert (select sum(amount) from public.coin_ledger where student_id = '22222222-2222-2222-2222-222222222222') = before,
    'deleting a game must not remove coins';
end $$;

-- Proposal acceptance criteria (context/qa-evidence.md) ----------------------------------------
\set cara '''55555555-5555-5555-5555-555555555555'''
insert into auth.users (id, email, raw_user_meta_data) values (:cara, 'c@test', '{"full_name":"Cara"}');

-- Must 1: roles are set once, and students can't use teacher tools or read answer keys.
select pg_temp.act_as(:cara) \g /dev/null
set role authenticated;
do $$ begin
  assert (select role from public.set_my_role('student')) = 'student', 'a new account picks its role once';
  perform pg_temp.expect_error($q$ select public.set_my_role('teacher') $q$, 'already set');
end $$;
reset role;
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.set_my_role('teacher') $q$, 'already set');
  perform pg_temp.expect_error(
    $q$ insert into public.classes (teacher_id, name, grade_level) values ('22222222-2222-2222-2222-222222222222', 'Mine', 3) $q$,
    'row-level security');
  assert (select count(*) from public.game_content) = 0, 'students must not read question sets (answer keys)';
  perform pg_temp.expect_error(
    $q$ select public.save_question_set('c1000000-0000-0000-0000-000000000001', 'x', '{}') $q$, 'not found');
end $$;
reset role;

-- Grades 3 to 7 (Virginia SOL middle school): a grade 7 class is fine, grade 8 is not.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare k uuid;
begin
  insert into public.classes (name, grade_level) values ('Seventh', 7) returning id into k;
  delete from public.classes where id = k;
  perform pg_temp.expect_error($q$ insert into public.classes (name, grade_level) values ('Eighth', 8) $q$,
    'classes_grade_level_check');
end $$;
reset role;

-- Must 2: a class gets a unique 6-character code; a student joins with it and is on the roster.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare
  a public.classes;
  b public.classes;
begin
  insert into public.classes (teacher_id, name, grade_level)
    values ('11111111-1111-1111-1111-111111111111', 'Room 6', 4) returning * into a;
  insert into public.classes (teacher_id, name, grade_level)
    values ('11111111-1111-1111-1111-111111111111', 'Room 7', 4) returning * into b;
  assert a.join_code ~ '^[A-HJKMNP-Z2-9]{6}$', 'join codes are 6 characters with no look-alikes: ' || a.join_code;
  assert a.join_code <> b.join_code, 'two classes got the same code';
  perform set_config('test.room6', a.join_code, false);
end $$;
reset role;
select pg_temp.act_as(:cara) \g /dev/null
set role authenticated;
do $$ begin
  -- A wrong code returns no class (not an error), so the attempt is recorded.
  assert (select id from public.join_class('NOPE22')) is null, 'a wrong code joins nothing';
  -- Codes are matched ignoring case and spaces.
  assert (select name from public.join_class(' ' || lower(current_setting('test.room6')) || ' ')) = 'Room 6',
    'a student should join with a valid code';
  assert (select count(*) from public.classes where name = 'Room 6') = 1, 'the student should see the class they joined';
end $$;
reset role;
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert exists (
    select 1 from public.class_members m join public.classes c on c.id = m.class_id
    join public.profiles p on p.id = m.student_id
    where c.name = 'Room 6' and p.display_name = 'Cara'
  ), 'the student should appear on the teacher''s roster';
  perform pg_temp.expect_error($q$ select public.join_class(current_setting('test.room6')) $q$, 'only students');
end $$;
reset role;

-- Must 5: one student can't read or change another student's results.
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$ begin
  assert exists (select 1 from public.play_sessions), 'a student should read their own plays';
  assert not exists (select 1 from public.play_sessions where student_id = '22222222-2222-2222-2222-222222222222'),
    'a student must not read another student''s plays';
  assert not exists (
    select 1 from public.play_answers pa
    where pa.session_id in (select id from public.play_sessions where student_id = '22222222-2222-2222-2222-222222222222')
  ), 'a student must not read another student''s answers';
  assert (select count(*) from public.play_answers pa
          join public.play_sessions ps on ps.id = pa.session_id
          where ps.student_id <> '33333333-3333-3333-3333-333333333333') = 0,
    'every answer a student can read must be their own';
  perform pg_temp.expect_error($q$ update public.play_sessions set score = 99 $q$, 'permission denied');
  perform pg_temp.expect_error($q$ delete from public.play_answers $q$, 'permission denied');
  -- Another student's profile is private too.
  assert not exists (select 1 from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
    'a student must not read another student''s profile';
end $$;
reset role;

-- Should 2: editing a played question set saves a new version; earlier results keep theirs.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare
  played_before integer := (select count(*) from public.play_sessions where content_id = 'c1000000-0000-0000-0000-000000000001');
  ana_scores text := (select string_agg(score::text, ',' order by completed_at) from public.play_sessions
                      where content_id = 'c1000000-0000-0000-0000-000000000001' and student_id = '22222222-2222-2222-2222-222222222222');
  new_id uuid;
begin
  assert played_before > 0, 'the quiz should have plays before the edit';
  new_id := public.save_question_set('c1000000-0000-0000-0000-000000000001', 'Quiz (fixed)',
    '{"version":1,"title":"Quiz (fixed)","gradeLevel":3,"questions":[
      {"id":"q1","prompt":"a (typo fixed)","choices":["True","False"],"answerIndex":0},
      {"id":"q2","prompt":"b","choices":["True","False"],"answerIndex":1},
      {"id":"q3","prompt":"c","choices":["x","y","z"],"answerIndex":2}]}');
  assert new_id <> 'c1000000-0000-0000-0000-000000000001', 'a played set must be saved as a new version';
  assert (select archived_at is not null from public.game_content where id = 'c1000000-0000-0000-0000-000000000001'),
    'the old version should be archived';
  assert not exists (select 1 from public.game_instances where content_id = 'c1000000-0000-0000-0000-000000000001'),
    'games should move to the new version';
  assert (select question_set -> 'questions' -> 0 ->> 'prompt' from public.game_content where id = new_id) = 'a (typo fixed)',
    'the edit should be saved';
  assert (select count(*) from public.play_sessions where content_id = 'c1000000-0000-0000-0000-000000000001') = played_before,
    'earlier plays must keep their version';
  assert (select string_agg(score::text, ',' order by completed_at) from public.play_sessions
          where content_id = 'c1000000-0000-0000-0000-000000000001' and student_id = '22222222-2222-2222-2222-222222222222') = ana_scores,
    'earlier results must not change';
  -- Saving over the archived version is refused (someone else already changed it).
  perform pg_temp.expect_error(
    $q$ select public.save_question_set('c1000000-0000-0000-0000-000000000001', 'x', '{}') $q$, 'changed somewhere else');
end $$;
reset role;

-- Cosmetics shop (game-design §12) ------------------------------------------------------------
do $$ begin
  assert (select count(*) from public.cosmetic_items) = 10, 'the shop should have 10 items';
  assert (select rewards_enabled from public.classes where id = 'c0000000-0000-0000-0000-000000000001'),
    'rewards are on by default';
end $$;

select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  before integer := public.my_coin_balance();
  item record;
begin
  assert before >= 40, 'Ana should have coins to spend, has ' || before;
  perform public.buy_cosmetic('burst-pink');
  assert public.my_coin_balance() = before - 40, 'buying should cost the item''s price';
  assert exists (select 1 from public.student_cosmetics where item_id = 'burst-pink'), 'the item should be owned';
  assert (select amount from public.coin_ledger where reason = 'purchase' and cosmetic_id = 'burst-pink') = -40,
    'a purchase is a negative ledger row';
  perform pg_temp.expect_error($q$ select public.buy_cosmetic('burst-pink') $q$, 'already have');
  perform pg_temp.expect_error($q$ select public.buy_cosmetic('nope') $q$, 'no such item');

  -- Equip only what you own, in its own slot; null goes back to the classic look.
  perform pg_temp.expect_error($q$ select public.equip_cosmetic('reef-shell', 'shell-sunset') $q$, 'don''t have');
  perform pg_temp.expect_error($q$ select public.equip_cosmetic('boat-sail', 'burst-pink') $q$, 'not for that slot');
  perform public.equip_cosmetic('fish-burst', 'burst-pink');
  assert (select item_id from public.student_equipped where slot = 'fish-burst') = 'burst-pink', 'equip should stick';
  perform public.equip_cosmetic('fish-burst', null);
  assert not exists (select 1 from public.student_equipped where slot = 'fish-burst'), 'null should unequip';

  -- Spend down: every refused item costs more than the balance, which never goes negative.
  for item in select * from public.cosmetic_items order by price, id loop
    begin
      perform public.buy_cosmetic(item.id);
    exception when others then
      if sqlerrm ilike '%already have%' then
        continue;
      end if;
      assert sqlerrm ilike '%not enough coins%', 'unexpected error: ' || sqlerrm;
      assert item.price > public.my_coin_balance(), 'refused an item the student could afford';
    end;
  end loop;
  assert public.my_coin_balance() >= 0, 'the balance went negative';

  -- Nobody writes the shop tables directly.
  perform pg_temp.expect_error($q$ insert into public.student_cosmetics (student_id, item_id)
    values ('22222222-2222-2222-2222-222222222222', 'hull-gold') $q$, 'permission denied');
  perform pg_temp.expect_error($q$ insert into public.student_equipped (student_id, slot, item_id)
    values ('22222222-2222-2222-2222-222222222222', 'boat-hull', 'hull-gold') $q$, 'permission denied');
  perform pg_temp.expect_error($q$ update public.cosmetic_items set price = 1 $q$, 'permission denied');
end $$;
reset role;

-- Cara has no coins: buying is refused and nothing changes.
select pg_temp.act_as(:cara) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.buy_cosmetic('cursor-coral') $q$, 'not enough coins');
  assert public.my_coin_balance() = 0 and not exists (select 1 from public.student_cosmetics),
    'a refused purchase must change nothing';
  assert (select count(*) from public.cosmetic_items) = 10, 'students can read the catalogue';
end $$;
reset role;

-- Ben can't see what Ana owns or wears.
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$ begin
  assert not exists (select 1 from public.student_cosmetics where student_id = '22222222-2222-2222-2222-222222222222'),
    'a student must not read another student''s items';
  assert not exists (select 1 from public.student_equipped where student_id = '22222222-2222-2222-2222-222222222222'),
    'a student must not read another student''s equipped items';
  -- Students can't switch rewards off for the class.
  update public.classes set rewards_enabled = false where id = 'c0000000-0000-0000-0000-000000000001';
end $$;
reset role;
do $$ begin
  assert (select rewards_enabled from public.classes where id = 'c0000000-0000-0000-0000-000000000001'),
    'a student switched rewards off';
end $$;

-- The teacher can switch rewards off; coins still accrue (they're only hidden in the app).
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
update public.classes set rewards_enabled = false where id = 'c0000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000004');
begin
  assert not (select rewards_enabled from public.classes where id = 'c0000000-0000-0000-0000-000000000001'),
    'the teacher should switch rewards off';
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  perform public.finish_play(s);
  assert (select coins_awarded from public.play_rewards(s)) > 0, 'coins still accrue with rewards off';
end $$;
reset role;

-- Goal progress: when each student first met each game's goal (Completed / Late / Not met yet) ------
-- Its own question set (q1 -> 0, q2 -> 1, q3 -> 2) and three 60%-goal games: due far ahead, due long ago,
-- and one for Ana only.
\set progset '''c1000000-0000-0000-0000-0000000000c1'''
\set progsoon '''9a000000-0000-0000-0000-0000000000c1'''
\set proglate '''9a000000-0000-0000-0000-0000000000c2'''
\set progana '''9a000000-0000-0000-0000-0000000000c3'''
insert into public.game_content (id, teacher_id, title, question_set) values (:progset, :teacher, 'Progress',
  '{"version":1,"title":"Progress","gradeLevel":3,"questions":[
    {"id":"q1","prompt":"a","choices":["True","False"],"answerIndex":0},
    {"id":"q2","prompt":"b","choices":["True","False"],"answerIndex":1},
    {"id":"q3","prompt":"c","choices":["x","y","z"],"answerIndex":2}]}');
insert into public.game_instances (id, class_id, content_id, template, title, goal_percent, due_at) values
  (:progsoon, :klass, :progset, 'target-shoot', 'Due later', 60, '2099-01-01T00:00:00Z'),
  (:proglate, :klass, :progset, 'target-shoot', 'Due long ago', 60, '2000-01-01T00:00:00Z');
insert into public.game_instances (id, class_id, content_id, template, title, goal_percent, student_ids)
  values (:progana, :klass, :progset, 'target-shoot', 'Ana only', 60, array[:ana]::uuid[]);

-- Ana: a perfect practice play (never counts), then 1 of 3 (not met), then 3 of 3 (met), then 3 of 3 again.
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  game constant uuid := '9a000000-0000-0000-0000-0000000000c1';
  s uuid;
  met uuid;
begin
  s := public.start_play(game, array['q1', 'q2', 'q3']);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  perform public.finish_play(s);
  assert not exists (
    select 1 from public.class_goal_progress('c0000000-0000-0000-0000-000000000001') where game_id = game
  ), 'a practice play must not meet a goal';

  s := public.start_play(game);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 0);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  assert not exists (
    select 1 from public.class_goal_progress('c0000000-0000-0000-0000-000000000001') where game_id = game
  ), '1 of 3 must not meet a 60% goal';

  for i in 1..2 loop
    s := public.start_play(game);
    perform public.submit_answer(s, 'q1', 0);
    perform public.submit_answer(s, 'q2', 1);
    perform public.submit_answer(s, 'q3', 2);
    perform public.finish_play(s);
    if i = 1 then
      met := s;
    end if;
  end loop;
  assert (select met_at from public.class_goal_progress('c0000000-0000-0000-0000-000000000001') where game_id = game)
       = (select completed_at from public.play_sessions where id = met),
    'met_at should be when the goal was first met, not the latest play';
  -- A student sees only their own progress.
  assert not exists (
    select 1 from public.class_goal_progress('c0000000-0000-0000-0000-000000000001')
    where student_id <> '22222222-2222-2222-2222-222222222222'
  ), 'a student must see only their own goal progress';
end $$;
reset role;

-- Ben meets the goal on the game that was due long ago (Late, worked out from met_at), and plays the
-- Ana-only game's questions nowhere (he can't start it).
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-0000000000c2');
begin
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  assert (select met_at > '2000-01-01T00:00:00Z' from public.class_goal_progress('c0000000-0000-0000-0000-000000000001')
          where game_id = '9a000000-0000-0000-0000-0000000000c2'),
    '2 of 3 should meet a 60% goal, after the due date';
end $$;
reset role;

-- The teacher sees everyone; a game for some students lists only them.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.class_goal_progress('c0000000-0000-0000-0000-000000000001')
          where game_id in ('9a000000-0000-0000-0000-0000000000c1', '9a000000-0000-0000-0000-0000000000c2')) = 2,
    'the teacher should see Ana''s and Ben''s progress';
  assert (select count(*) from public.game_goal_status('9a000000-0000-0000-0000-0000000000c3')) = 1,
    'goal status for a game for some students lists only them';
  -- class_goal_progress and game_goal_status agree on who met the goal.
  assert (select bool_and(g.goal_met = exists (
            select 1 from public.class_goal_progress('c0000000-0000-0000-0000-000000000001') p
            where p.game_id = '9a000000-0000-0000-0000-0000000000c1' and p.student_id = g.student_id))
          from public.game_goal_status('9a000000-0000-0000-0000-0000000000c1') g),
    'goal progress and goal status disagree';
end $$;
reset role;

-- Attempt details: each answer keeps its time and how its points split (base, speed, streak) -----
select pg_temp.act_as(:ben) \g /dev/null
set role authenticated;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000001');
  a public.play_answers;
begin
  -- Timed (10 s) speed-bonus game: right at 5 s, wrong at 3 s, and a timeout.
  perform public.submit_answer(s, 'q1', 0, 5000);
  perform public.submit_answer(s, 'q2', 0, 3000);
  perform public.submit_answer(s, 'q3', -1, 10000);
  select * into a from public.play_answers where session_id = s and question_id = 'q1';
  assert a.points = 750 and a.elapsed_ms = 5000 and a.speed_points = 250 and a.streak_points = 0,
    format('a right answer at 5 s should store 750 = 500 base + 250 speed, got %s', a);
  select * into a from public.play_answers where session_id = s and question_id = 'q2';
  assert a.points = 0 and a.elapsed_ms = 3000 and a.speed_points = 0 and a.streak_points = 0,
    format('a wrong answer stores its time and no points, got %s', a);
  select * into a from public.play_answers where session_id = s and question_id = 'q3';
  assert a.chosen_index = -1 and a.elapsed_ms = 10000 and a.points = 0, format('a timeout keeps the limit as its time, got %s', a);
end $$;
reset role;

do $$ begin
  -- Reef Runner (no speed bonus): every right answer is 1000 plus its streak bonus.
  assert not exists (
    select 1 from public.play_answers pa
    join public.play_sessions ps on ps.id = pa.session_id
    join public.game_instances gi on gi.id = ps.game_instance_id
    where gi.template::text = 'reef-runner' and pa.is_correct and pa.streak_points <> pa.points - case when pa.big then 2000 else 1000 end
  ), 'Reef Runner streak bonus not stored';
  assert exists (select 1 from public.play_answers where streak_points = 2000),
    'the capped streak bonus (+2000) should be stored';
  -- Everywhere: the rest of the points is the base, 1000 or 500 (speed bonus) when right, 0 when wrong.
  assert not exists (
    select 1 from public.play_answers
    where speed_points is not null
      and (points - streak_points) / case when big then 2 else 1 end - speed_points / case when big then 2 else 1 end
        not in (case when is_correct then 1000 else 0 end, case when is_correct then 500 else 0 end)
  ), 'points must split into base + speed + streak';
  assert not exists (select 1 from public.play_answers where speed_points is null or streak_points is null),
    'new answers always store their points split';
end $$;

-- Classes: students cannot read other classes' games ---------------------------------------
select pg_temp.act_as('44444444-4444-4444-4444-444444444444') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.game_instances) = 0, 'a stranger must not see any games';
  assert (select count(*) from public.get_game_for_play('9a000000-0000-0000-0000-000000000001')) = 0, 'a stranger must not load a game';
  assert (select count(*) from public.game_goal_status('9a000000-0000-0000-0000-000000000004')) = 0, 'a stranger must not see goal status';
  assert (select count(*) from public.class_goal_progress('c0000000-0000-0000-0000-000000000001')) = 0,
    'a stranger must not see goal progress';
  assert (select count(*) from public.coin_ledger) = 0, 'a stranger must not see any coins';
  assert public.my_coin_balance() = 0, 'a stranger has no coins';
end $$;
reset role;

-- Question types: word bank, typed words, typed numbers, pick all that apply ----------------
insert into public.game_content (id, teacher_id, title, question_set)
  values ('c1000000-0000-0000-0000-000000000009', '11111111-1111-1111-1111-111111111111', 'Types',
  '{"version":1,"title":"Types","gradeLevel":3,"secret":"top","questions":[
    {"id":"w","type":"blank","prompt":"The cat ___.","choices":["sat","sit"],"answerIndex":0,"explanation":"Past tense of sit."},
    {"id":"t","type":"text","prompt":"___ is red.","answers":["Mars","the red planet"],"secret":"x"},
    {"id":"n","type":"number","prompt":"Half of 9?","answer":"9/2","image":"11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.png","imageAlt":"Nine apples"},
    {"id":"m","type":"multi","prompt":"Even?","choices":["2","3","4"],"answerIndexes":[0,2]},
    {"id":"o","type":"order","prompt":"Smallest first","items":["1","5","9"]},
    {"id":"p","type":"match","prompt":"Babies","pairs":[{"left":"cat","right":"kitten"},{"left":"dog","right":"puppy"}]}]}');
insert into public.game_instances (id, class_id, content_id, template, title, reveal_answers)
  values ('9a000000-0000-0000-0000-000000000009', 'c0000000-0000-0000-0000-000000000001',
    'c1000000-0000-0000-0000-000000000009', 'quiz', 'Types quiz', true);
insert into public.game_instances (id, class_id, content_id, template, title, time_limit_seconds, reveal_answers)
  values ('9a000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001',
    'c1000000-0000-0000-0000-000000000009', 'quiz', 'Timed types quiz', 20, false);

select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare
  g record;
  q jsonb;
  s uuid;
  r record;
  done public.play_sessions;
begin
  -- Students get each question rebuilt from id, type, prompt, and choices only.
  select * into g from public.get_game_for_play('9a000000-0000-0000-0000-000000000009');
  for q in select * from jsonb_array_elements(g.question_set -> 'questions') loop
    assert (select array_agg(k order by k) from jsonb_object_keys(q) k) <@ array['choices','id','image','imageAlt','lefts','prompt','type'],
      'a student question has extra keys: ' || q::text;
  end loop;
  assert not (g.question_set::text ~ '(answer|Mars|9/2|"x"|Past tense|items|pairs)'), 'an answer leaked: ' || g.question_set::text;
  assert g.question_set -> 'questions' -> 5 -> 'lefts' = '["cat","dog"]'::jsonb, 'matching sends the lefts in order';
  assert g.question_set -> 'questions' -> 2 ->> 'imageAlt' = 'Nine apples'
    and g.question_set -> 'questions' -> 2 ->> 'image' like '%.png', 'a question''s picture and description reach students';
  assert (select array_agg(c order by c) from jsonb_array_elements_text(g.question_set -> 'questions' -> 4 -> 'choices') c)
    = array['1','5','9'], 'put-in-order sends its items (shuffled)';
  assert g.question_set -> 'questions' -> 1 -> 'choices' = '[]'::jsonb, 'a typed question has no choices';

  s := public.start_play('9a000000-0000-0000-0000-000000000009');
  select * into r from public.submit_answer(s, 'w', 0);
  assert r.is_correct and r.correct_index = 0, 'word bank grades by choice';
  assert r.explanation is null, 'no explanation after a right answer';
  select * into r from public.submit_answer(s, 't', answer_text => '  THE red   Planet ');
  assert r.is_correct and r.correct_text = 'Mars' and r.recorded_index is null,
    'typed words ignore case and spaces and show an accepted answer';
  select * into r from public.submit_answer(s, 'n', answer_text => '4.5');
  assert r.is_correct and r.correct_text = '9/2', 'numbers compare by value (4.5 = 9/2)';
  select * into r from public.submit_answer(s, 'm', chosen_indexes => array[2, 0]);
  assert r.is_correct and r.correct_indexes = array[0, 2], 'pick-all is right on an exact match';
  -- A repeat returns the stored result.
  select * into r from public.submit_answer(s, 'n', answer_text => '4');
  assert r.is_correct, 'a repeat answer must return the original result';
  assert (select answer_text from public.play_answers where session_id = s and question_id = 't')
    = '  THE red   Planet ', 'the typed answer is stored as typed';
  select * into r from public.submit_answer(s, 'o', answer_list => array['1','5','9']);
  assert r.is_correct and r.correct_text = '1 → 5 → 9', 'the right order is right, and shown as words';
  select * into r from public.submit_answer(s, 'p', answer_list => array['kitten','puppy']);
  assert r.is_correct and r.correct_text = 'cat → kitten; dog → puppy', 'the right pairs are right';
  done := public.finish_play(s);
  assert done.score = 6 and done.total = 6, 'all six types count toward the score';

  -- Wrong answers, and answers of the wrong kind.
  s := public.start_play('9a000000-0000-0000-0000-000000000009');
  select * into r from public.submit_answer(s, 't', answer_text => 'Venus');
  assert not r.is_correct, 'a wrong word is wrong';
  select * into r from public.submit_answer(s, 'n', answer_text => '1/3');
  assert not r.is_correct, 'a wrong number is wrong';
  -- Checked before 'm' is answered: a repeat returns the stored result without checking.
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'm', chosen_indexes => array[]::integer[]) $q$, s), 'not in this question');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'm', chosen_indexes => array[0, 7]) $q$, s), 'not in this question');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'm', 0) $q$, s), 'not in this question');
  select * into r from public.submit_answer(s, 'm', chosen_indexes => array[0]);
  assert not r.is_correct, 'a partial pick is wrong';
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'o', 0) $q$, s), 'not valid');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'o', answer_list => array[]::text[]) $q$, s), 'not valid');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'w', answer_list => array['sat']) $q$, s), 'not in this question');
  select * into r from public.submit_answer(s, 'o', answer_list => array['5','1','9']);
  assert not r.is_correct, 'a wrong order is wrong';
  select * into r from public.submit_answer(s, 'p', answer_list => array['puppy','kitten']);
  assert not r.is_correct, 'wrong pairs are wrong';
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'w', answer_text => 'sat') $q$, s), 'not in this question');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'w', 0, answer_text => 'sat') $q$, s), 'not in this question');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'w', 5) $q$, s), 'not in this question');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'w', -1) $q$, s), 'not in this question');
  select * into r from public.submit_answer(s, 'w', 1);
  assert not r.is_correct and r.explanation = 'Past tense of sit.',
    'a wrong answer gets the explanation when answers are shown';

  -- Hidden answers stay hidden; a timeout works for every type in a timed game.
  s := public.start_play('9a000000-0000-0000-0000-00000000000a');
  select * into r from public.submit_answer(s, 'w', 1);
  assert not r.is_correct and r.correct_index is null, 'hidden answers are not revealed';
  assert r.explanation is null, 'no explanation when answers are hidden';
  select * into r from public.submit_answer(s, 't', -1, 20000);
  assert not r.is_correct and r.correct_text is null, 'a typed question can time out';
  select * into r from public.submit_answer(s, 'm', -1, 20000);
  assert not r.is_correct and r.correct_indexes is null, 'a pick-all question can time out';
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'n', answer_text => repeat('9', 61)) $q$, s), 'not valid');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'n', 0) $q$, s), 'not valid');
  perform pg_temp.expect_error(format($q$ select public.submit_answer(%L, 'n', answer_text => null) $q$, s), 'not valid');
end $$;
reset role;

do $$ begin
  assert public.answer_number('1,000') = array[1000, 1]::numeric[], 'thousands commas are ignored';
  assert public.answer_number('3/0') is null and public.answer_number('abc') is null
    and public.answer_number('.') is null, 'only numbers parse';
  assert public.answer_number('-.5') = array[-0.5, 1]::numeric[], 'a bare decimal parses';
  -- Mixed numbers (parseNumber in src/lib/grading.ts has the same cases).
  assert public.answer_number('4 1/2') = array[9, 2]::numeric[], '4 1/2 is four and a half, not 41/2';
  assert public.answer_number(' 4  1 / 2 ') = array[9, 2]::numeric[], 'extra spaces in a mixed number';
  assert public.answer_number('-2 3/4') = array[-11, 4]::numeric[], 'a negative mixed number';
  assert public.answer_number('1,000 1/2') = array[2001, 2]::numeric[], 'a mixed number with a thousands comma';
  assert public.answer_number('3 / 4') = array[3, 4]::numeric[], 'spaces around the slash';
  assert public.answer_number('1 000') = array[1000, 1]::numeric[], 'spaces in a whole number';
  assert public.answer_number('4 1/0') is null and public.answer_number('4 1/2 3') is null,
    'a mixed number needs a real fraction and nothing after it';
  assert public.answer_key(e' New\tYork ') = 'new york', 'typed words compare without case or extra spaces';
end $$;

-- Error reports: signed-in users can add their own and read none ---------------------------
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$ begin
  insert into public.client_errors (message, url) values ('Boom', '/home');
  perform pg_temp.expect_error('select count(*) from public.client_errors', 'permission denied');
  perform pg_temp.expect_error(
    $q$ insert into public.client_errors (user_id, message) values ('33333333-3333-3333-3333-333333333333', 'x') $q$,
    'row-level security');
  perform pg_temp.expect_error($q$ insert into public.client_errors (message) values ('') $q$, 'check');
  perform pg_temp.expect_error($q$ delete from public.client_errors $q$, 'permission denied');
end $$;
reset role;
set role anon;
do $$ begin
  perform pg_temp.expect_error($q$ insert into public.client_errors (message) values ('x') $q$, 'permission denied');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.client_errors where user_id = '22222222-2222-2222-2222-222222222222' and message = 'Boom') = 1,
    'the report is stored with who sent it';
end $$;

-- Class reef: grows from everyone's best stars, averaged per student, and never shrinks -------
insert into public.classes (id, teacher_id, name, grade_level)
  values ('c0000000-0000-0000-0000-0000000000ee', '11111111-1111-1111-1111-111111111111', 'Reef class', 3);
insert into public.class_members (class_id, student_id) values
  ('c0000000-0000-0000-0000-0000000000ee', '22222222-2222-2222-2222-222222222222'),
  ('c0000000-0000-0000-0000-0000000000ee', '33333333-3333-3333-3333-333333333333');
insert into public.game_instances (id, class_id, content_id, template, title)
  values ('9a000000-0000-0000-0000-0000000000ee', 'c0000000-0000-0000-0000-0000000000ee',
    'c1000000-0000-0000-0000-000000000001', 'fish-catch', 'Reef game');

do $$ begin
  assert (select reef_enabled and reef_unlocked = 0 from public.classes
    where id = 'c0000000-0000-0000-0000-0000000000ee'), 'a new class has the reef on and nothing unlocked';
  assert public.reef_items_for(0.49) = 0 and public.reef_items_for(0.5) = 1
    and public.reef_items_for(2.9) = 4 and public.reef_items_for(15) = 12 and public.reef_items_for(99) = 12,
    'items unlock at the thresholds';
end $$;

select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-0000000000ee');
  r record;
begin
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 2);
  perform public.finish_play(s);
  -- Ana's 3 stars over 2 students: average 1.5, so 3 items.
  select * into r from public.class_reef('c0000000-0000-0000-0000-0000000000ee');
  assert r.unlocked = 3 and r.average = 1.5, 'reef should be 3 items at 1.5, got ' || r.unlocked || ' at ' || r.average;
  -- A practice play never counts.
  s := public.start_play('9a000000-0000-0000-0000-0000000000ee', array['q1']);
  perform public.submit_answer(s, 'q1', 0);
  perform public.finish_play(s);
  assert (select average from public.class_reef('c0000000-0000-0000-0000-0000000000ee')) = 1.5,
    'practice plays do not change the reef';
  perform pg_temp.expect_error('select public.class_reef_average(''c0000000-0000-0000-0000-0000000000ee'')', 'permission denied');
end $$;
reset role;

select pg_temp.act_as('44444444-4444-4444-4444-444444444444') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.class_reef('c0000000-0000-0000-0000-0000000000ee')) = 0,
    'a stranger must not see a class reef';
end $$;
reset role;

-- The teacher removes Ana: the average drops, the reef keeps what it unlocked.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$
declare r record;
begin
  delete from public.class_members
    where class_id = 'c0000000-0000-0000-0000-0000000000ee' and student_id = '22222222-2222-2222-2222-222222222222';
  select * into r from public.class_reef('c0000000-0000-0000-0000-0000000000ee');
  assert r.average = 0 and r.unlocked = 3, 'the reef never shrinks when a student leaves';
end $$;
reset role;

-- Reef shop: class stars unlock items, students' coins buy them (game-design §11) ------------
-- The reef class has 3 unlocks; Ben (still in it) gets 200 more coins to spend.
insert into public.coin_ledger (student_id, game_id, amount, reason, question_id)
  values ('33333333-3333-3333-3333-333333333333', '9a000000-0000-0000-0000-0000000000ee', 200,
    'first_correct', 'reef-test');

select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare
  reef constant uuid := 'c0000000-0000-0000-0000-0000000000ee';
  fish uuid;
  left_over integer;
  before integer := public.my_coin_balance();
begin
  assert (select count(*) from public.reef_catalog) = 41, 'the reef catalogue should have 41 items';
  left_over := public.buy_reef_item(reef, 'treasure-chest', 3000, 1500);
  assert left_over = before - 30 and public.my_coin_balance() = before - 30, 'a chest costs 30';
  perform public.buy_reef_item(reef, 'clownfish', 3100, 1500);
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'octopus', 10, 10) $q$, 'unlocked that yet');
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'seagrass', null, null) $q$, 'choose a spot');
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'seagrass', 7000, 10) $q$, 'choose a spot');
  perform public.buy_reef_item(reef, 'sunlit', 1, 1); -- water ignores the spot
  assert (select x is null from public.class_reef_items(reef) where item_id = 'sunlit'), 'water has no position';

  select id into fish from public.class_reef_items(reef) where item_id = 'clownfish';
  perform public.upgrade_reef_item(fish); -- level 2: 25
  perform public.upgrade_reef_item(fish); -- level 3: 50
  perform pg_temp.expect_error(format('select public.upgrade_reef_item(%L)', fish), 'as big as it gets');
  assert public.my_coin_balance() = before - 30 - 25 - 60 - 25 - 50, 'buys and upgrades cost their prices';
  assert (select level = 3 and mine and spent = 100 from public.class_reef_items(reef) where id = fish),
    'the fish is level 3, Ben''s, with 100 coins spent';
  perform public.move_reef_item(fish, 3300, 1100);
  assert (select x = 3300 and y = 1100 from public.class_reef_items(reef) where id = fish), 'the owner moves it';
  if public.my_coin_balance() < 45 then
    perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'sandcastle', 10, 10) $q$, 'not enough coins');
  end if;
  perform pg_temp.expect_error($q$ select * from public.reef_items $q$, 'permission denied');
end $$;
reset role;

-- More coins: at most 8 placed things per student (water doesn't count).
insert into public.coin_ledger (student_id, game_id, amount, reason, question_id)
  values ('33333333-3333-3333-3333-333333333333', '9a000000-0000-0000-0000-0000000000ee', 1000,
    'first_correct', 'reef-test-2');
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$ begin
  for i in 1..6 loop
    perform public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'seagrass', 3000 + 20 * i, 1700);
  end loop;
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'seagrass', 3000, 1500) $q$, '8 things');
  perform pg_temp.expect_error($q$ select public.remove_reef_item((select id from public.class_reef_items('c0000000-0000-0000-0000-0000000000ee') limit 1)) $q$, 'teacher');
end $$;
reset role;

-- A student outside the class can't see, buy, or move anything.
select id as reef_fish from public.reef_items where item_id = 'clownfish' \gset
select pg_temp.act_as('44444444-4444-4444-4444-444444444444') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.class_reef_items('c0000000-0000-0000-0000-0000000000ee')) = 0,
    'a stranger must not see the reef''s items';
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'treasure-chest', 5, 5) $q$, 'only students in this class');
end $$;
select pg_temp.expect_error(format('select public.move_reef_item(%L, 1, 1)', :'reef_fish'), 'who added it') \g /dev/null
reset role;

-- A classmate in the same class sees Ben's fish but can't move it (Ana rejoins for this, then leaves again).
insert into public.class_members (class_id, student_id)
  values ('c0000000-0000-0000-0000-0000000000ee', '22222222-2222-2222-2222-222222222222');
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$ begin
  assert (select not mine and x = 3300 and y = 1100 from public.class_reef_items('c0000000-0000-0000-0000-0000000000ee')
    where item_id = 'clownfish'), 'a classmate sees Ben''s fish, not as theirs';
end $$;
select pg_temp.expect_error(format('select public.move_reef_item(%L, 3000, 1500)', :'reef_fish'), 'who added it') \g /dev/null
select pg_temp.expect_error(format('select public.move_reef_item(%L, null, null, %L)', :'reef_fish', 'home-1'), 'who added it') \g /dev/null
reset role;
do $$ begin
  assert (select x = 3300 and y = 1100 and plot_id is null from public.reef_items where item_id = 'clownfish'),
    'a classmate''s move must leave the fish where Ben put it';
end $$;
delete from public.class_members
  where class_id = 'c0000000-0000-0000-0000-0000000000ee' and student_id = '22222222-2222-2222-2222-222222222222';

-- The teacher sees who added what and removes the fish: Ben gets all 100 coins back.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$
declare fish uuid;
begin
  select id into fish from public.class_reef_items('c0000000-0000-0000-0000-0000000000ee') where item_id = 'clownfish';
  assert (select added_by is not null and not mine from public.class_reef_items('c0000000-0000-0000-0000-0000000000ee') where id = fish),
    'the teacher sees who added it';
  perform public.remove_reef_item(fish);
  assert not exists (select 1 from public.class_reef_items('c0000000-0000-0000-0000-0000000000ee') where id = fish), 'removed';
  update public.classes set rewards_enabled = false where id = 'c0000000-0000-0000-0000-0000000000ee';
end $$;
reset role;
do $$ begin
  assert (select sum(amount) from public.coin_ledger
    where student_id = '33333333-3333-3333-3333-333333333333' and reason = 'reef_refund') = 100,
    'removing refunds what was paid, upgrades included';
end $$;

-- With rewards off the shop is closed.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ee', 'treasure-chest', 5, 5) $q$, 'turned off');
end $$;
reset role;

-- Reef world: plots, free decor, the pause switch, caps, avatars --------------------------------
insert into public.classes (id, teacher_id, name, grade_level, reef_unlocked)
  values ('c0000000-0000-0000-0000-0000000000ef', '11111111-1111-1111-1111-111111111111', 'World class', 3, 12);
insert into public.class_members (class_id, student_id) values
  ('c0000000-0000-0000-0000-0000000000ef', '22222222-2222-2222-2222-222222222222'),
  ('c0000000-0000-0000-0000-0000000000ef', '33333333-3333-3333-3333-333333333333');
insert into public.coin_ledger (student_id, game_id, amount, reason, question_id) values
  ('22222222-2222-2222-2222-222222222222', '9a000000-0000-0000-0000-0000000000ee', 2000, 'first_correct', 'world-1'),
  ('33333333-3333-3333-3333-333333333333', '9a000000-0000-0000-0000-0000000000ee', 2000, 'first_correct', 'world-2');

select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare
  world constant uuid := 'c0000000-0000-0000-0000-0000000000ef';
  before integer := public.my_coin_balance();
  bench uuid;
  changed timestamptz;
begin
  assert (select count(*) from public.reef_plots) = 70 and (select count(*) from public.reef_districts) = 9,
    'the world has 9 districts and 70 plots';
  perform public.buy_reef_item(world, 'basketball-court', null, null, 'sports-cove-1');
  assert public.my_coin_balance() = before - 200, 'a basketball court costs 200';
  assert (select x = 2500 and y = 300 and plot_id = 'sports-cove-1'
    from public.class_reef_items(world) where item_id = 'basketball-court'), 'a building stands on its plot';
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'swim-lanes', null, null, 'sports-cove-1') $q$, 'wrong size');
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'swim-lanes', null, null, null) $q$, 'choose a plot');
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'swim-lanes', null, null, 'nowhere-1') $q$, 'choose a plot');
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'seagrass', 7000, 10) $q$, 'choose a spot');
  perform public.buy_reef_item(world, 'seagrass', 100, 100); -- free decor goes anywhere in a district
  perform public.buy_reef_item(world, 'bench', null, null, 'home-3');
  select id into bench from public.class_reef_items(world) where item_id = 'bench';
  select changed_at into changed from public.class_reef_items(world) where id = bench;
  perform public.upgrade_reef_item(bench);
  assert (select changed_at > changed from public.class_reef_items(world) where id = bench), 'upgrades update changed_at';
  perform public.move_reef_item(bench, null, null, 'home-4');
  assert (select plot_id = 'home-4' and x = 3850 and y = 1200 from public.class_reef_items(world) where id = bench),
    'moving a building moves it to the new plot';
  perform public.buy_reef_item(world, 'beach-ball', null, null, 'sports-cove-5');
  perform pg_temp.expect_error(format('select public.move_reef_item(%L, null, null, %L)', bench, 'sports-cove-5'), 'taken');
  perform pg_temp.expect_error(format('select public.move_reef_item(%L, null, null, %L)', bench, 'home-1'), 'wrong size');
end $$;
reset role;

-- Ana can't take Ben's plot, is not charged for trying, and can take the next one.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$
declare before integer := public.my_coin_balance();
begin
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'basketball-court', null, null, 'sports-cove-1') $q$, 'taken');
  assert public.my_coin_balance() = before, 'a refused purchase costs nothing';
  perform public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'basketball-court', null, null, 'sports-cove-2');
  assert public.my_coin_balance() = before - 200;
  assert (select count(*) from public.student_avatars) = 0, 'no avatars yet';
  insert into public.student_avatars (student_id, species, colour, pattern, accessory)
    values ('22222222-2222-2222-2222-222222222222', 'tang', '#2f7fd1', 'stripes', 'crown');
  perform pg_temp.expect_error($q$ insert into public.student_avatars (student_id, species, colour, pattern)
    values ('33333333-3333-3333-3333-333333333333', 'tang', '#2f7fd1', 'plain') $q$, 'row-level security');
  perform pg_temp.expect_error($q$ update public.student_avatars set colour = 'red' $q$, 'violates check');
  perform pg_temp.expect_error($q$ update public.student_avatars set accessory = 'free text here' $q$, 'violates check');
end $$;
reset role;

-- Classmates and the teacher see the class's fish; a stranger doesn't.
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.class_avatars('c0000000-0000-0000-0000-0000000000ef')) = 1, 'a classmate sees the class fish';
  assert (select count(*) from public.student_avatars) = 0, 'but cannot read the table directly';
end $$;
reset role;
select pg_temp.act_as('44444444-4444-4444-4444-444444444444') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.class_avatars('c0000000-0000-0000-0000-0000000000ef')) = 0, 'a stranger sees no fish';
end $$;
reset role;

-- The teacher pauses the reef: no buying or moving, no charge; resuming restores it.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
update public.classes set reef_paused = true where id = 'c0000000-0000-0000-0000-0000000000ef';
reset role;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare before integer := public.my_coin_balance();
begin
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'seagrass', 100, 100) $q$, 'paused');
  perform pg_temp.expect_error($q$ select public.upgrade_reef_item((select id from public.class_reef_items('c0000000-0000-0000-0000-0000000000ef') where item_id = 'bench')) $q$, 'paused');
  perform pg_temp.expect_error($q$ select public.move_reef_item((select id from public.class_reef_items('c0000000-0000-0000-0000-0000000000ef') where item_id = 'bench'), null, null, 'home-3') $q$, 'paused');
  assert public.my_coin_balance() = before, 'nothing is charged while paused';
end $$;
reset role;
update public.classes set reef_paused = false where id = 'c0000000-0000-0000-0000-0000000000ef';

-- The teacher removes the court: Ben gets all 200 coins back, and the plot is free again.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$ begin
  perform public.remove_reef_item((select id from public.class_reef_items('c0000000-0000-0000-0000-0000000000ef') where item_id = 'basketball-court' and plot_id = 'sports-cove-1'));
end $$;
reset role;
do $$ begin
  assert (select sum(amount) from public.coin_ledger
    where student_id = '33333333-3333-3333-3333-333333333333' and reef_catalog_id = 'basketball-court' and reason = 'reef_refund') = 200,
    'removing a building refunds what was paid';
  assert not exists (select 1 from public.reef_items where plot_id = 'sports-cove-1'), 'the plot is free again';
end $$;

-- A class holds 5 things per enrolled student, at least 40: fill it, then it's full.
insert into public.reef_items (class_id, item_id, x, y)
  select 'c0000000-0000-0000-0000-0000000000ef', 'seagrass', 100, 100 from generate_series(1, 40);
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.buy_reef_item('c0000000-0000-0000-0000-0000000000ef', 'seagrass', 100, 100) $q$, 'reef is full');
end $$;
reset role;

-- Reef starter: one free small building per student per class, even with no coins ---------
insert into auth.users (id, email, raw_user_meta_data) values
  ('77777777-7777-7777-7777-777777777777', 'starter@test', '{"full_name":"Sam Starter"}');
update public.profiles set role = 'student' where id = '77777777-7777-7777-7777-777777777777';
insert into public.classes (id, teacher_id, name, grade_level)
  values ('c0000000-0000-0000-0000-0000000000f1', '11111111-1111-1111-1111-111111111111', 'Starter class', 3);
insert into public.class_members (class_id, student_id)
  values ('c0000000-0000-0000-0000-0000000000f1', '77777777-7777-7777-7777-777777777777');

select pg_temp.act_as('77777777-7777-7777-7777-777777777777') \g /dev/null
set role authenticated;
do $$
declare cls constant uuid := 'c0000000-0000-0000-0000-0000000000f1';
begin
  assert public.my_coin_balance() = 0, 'the new student has no coins';
  assert (select reef_unlocked from public.classes where id = cls) = 0, 'and the class has unlocked nothing';
  perform pg_temp.expect_error($q$ select public.claim_reef_starter('c0000000-0000-0000-0000-0000000000f1', 'library', 'home-1') $q$, 'starter');
  perform pg_temp.expect_error($q$ select public.claim_reef_starter('c0000000-0000-0000-0000-0000000000f1', 'bench', 'home-1') $q$, 'wrong size');
  perform public.claim_reef_starter(cls, 'bench', 'home-3');
  assert (select count(*) from public.class_reef_items(cls) where item_id = 'bench' and mine and plot_id = 'home-3') = 1,
    'a zero-coin student gets the free starter on the plot they chose';
  assert public.my_coin_balance() = 0, 'the starter is free';
  assert (select count(*) from public.reef_starter_claims) = 1, 'the student sees their claim';
  perform pg_temp.expect_error($q$ select public.claim_reef_starter('c0000000-0000-0000-0000-0000000000f1', 'lantern', 'home-4') $q$, 'already');
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.coin_ledger where student_id = '77777777-7777-7777-7777-777777777777'),
    'claiming the starter writes no ledger row';
end $$;

-- Reef name tags: on by default; the teacher can turn them off, a student can't ----------------
do $$ begin
  assert (select reef_name_tags from public.classes where id = 'c0000000-0000-0000-0000-0000000000f1'),
    'name tags start on';
end $$;
select pg_temp.act_as('77777777-7777-7777-7777-777777777777') \g /dev/null
set role authenticated;
update public.classes set reef_name_tags = false where id = 'c0000000-0000-0000-0000-0000000000f1';
reset role;
do $$ begin
  assert (select reef_name_tags from public.classes where id = 'c0000000-0000-0000-0000-0000000000f1'),
    'a student cannot turn name tags off';
end $$;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
update public.classes set reef_name_tags = false, reef_paused = true
  where id = 'c0000000-0000-0000-0000-0000000000f1';
reset role;
do $$ begin
  assert (select not reef_name_tags and reef_paused from public.classes where id = 'c0000000-0000-0000-0000-0000000000f1'),
    'the teacher turns name tags off and pauses the reef';
end $$;

-- Class safety (chunk 1) --------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('88888888-8888-8888-8888-888888888888', 'jo@test', '{"full_name":"Jo Newcomer"}');
update public.profiles set role = 'student' where id = '88888888-8888-8888-8888-888888888888';
create temp table codes (old text, fresh text);
grant all on codes to authenticated;

-- The teacher refreshes the join code: the old one stops working. Nobody else can.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$
declare old text := (select join_code from public.classes where id = 'c0000000-0000-0000-0000-000000000001');
declare fresh text := public.refresh_join_code('c0000000-0000-0000-0000-000000000001');
begin
  assert fresh <> old and fresh ~ '^[A-Z2-9]{6}$', 'a new six-character code';
  assert (select join_code from public.classes where id = 'c0000000-0000-0000-0000-000000000001') = fresh;
  insert into codes values (old, fresh);
  update public.classes set join_locked = true where id = 'c0000000-0000-0000-0000-000000000001';
end $$;
reset role;
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.refresh_join_code('c0000000-0000-0000-0000-000000000001') $q$, 'only the class');
  -- Already in the class: rejoining with the new code still works while joining is closed.
  perform public.join_class((select fresh from codes));
end $$;
reset role;
select pg_temp.act_as('88888888-8888-8888-8888-888888888888') \g /dev/null
set role authenticated;
do $$ begin
  assert (select id from public.join_class((select old from codes))) is null, 'an old code joins nothing';
  perform pg_temp.expect_error(format('select public.join_class(%L)', (select fresh from codes)), 'isn''t taking new students');
end $$;
reset role;
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
update public.classes set join_locked = false where id = 'c0000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.act_as('88888888-8888-8888-8888-888888888888') \g /dev/null
set role authenticated;
do $$ begin
  perform public.join_class((select fresh from codes));
  assert exists (select 1 from public.class_members where class_id = 'c0000000-0000-0000-0000-000000000001'),
    'joining works again once the teacher reopens the class';
end $$;
reset role;

-- Server-side timing: a start the student's device reported is the one that counts.
create temp table timing (session uuid);
grant all on timing to authenticated;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare s uuid := public.start_play('9a000000-0000-0000-0000-000000000001');
begin
  insert into timing values (s);
  perform public.start_question(s, 'q1');
  perform public.start_question(s, 'q2');
  perform public.start_question(s, 'q3');
  perform pg_temp.expect_error(format('select public.start_question(%L, %L)',
    '00000000-0000-0000-0000-000000000000', 'q1'), 'not found');
end $$;
reset role;
-- Pretend q1 appeared a minute ago (the tab was hidden), q2 ten seconds ago, q3 just now.
update public.play_question_starts set started_at = clock_timestamp() - interval '60 seconds'
  where session_id = (select session from timing) and question_id = 'q1';
update public.play_question_starts set started_at = clock_timestamp() - interval '10 seconds'
  where session_id = (select session from timing) and question_id = 'q2';
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare s uuid := (select session from timing);
declare r record;
begin
  -- Restarting q1's clock does nothing: the first report counts.
  perform public.start_question(s, 'q1');
  select * into r from public.submit_answer(s, 'q1', 0, 1000);
  assert not r.is_correct and r.recorded_index = -1 and r.points = 0,
    'an answer long after the 10 s limit counts as timed out';
  select * into r from public.submit_answer(s, 'q2', 1, 0);
  assert r.is_correct and r.points <= 610,
    'a claimed instant answer 10 s after the question appeared earns points for about 8 s, got ' || r.points;
  select * into r from public.submit_answer(s, 'q3', 2, 3000);
  assert r.is_correct and r.points = 850, 'a quick answer that matches the server keeps its points, got ' || r.points;
end $$;
reset role;

-- Absent students don't hold back the reef: the average is over students active in 14 days.
insert into public.class_members (class_id, student_id, joined_at)
  values ('c0000000-0000-0000-0000-0000000000f1', '88888888-8888-8888-8888-888888888888', now() - interval '30 days');
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$ begin
  assert (select active from public.class_reef('c0000000-0000-0000-0000-0000000000f1')) = 1,
    'a student who joined a month ago and never played does not count';
end $$;
reset role;

-- The teaching loop (chunk 2) ---------------------------------------------------------------
-- A game for some students: Ben only.
insert into public.game_instances (id, class_id, content_id, template, title, student_ids, time_limit_seconds, speed_bonus)
  values ('9a000000-0000-0000-0000-0000000000b1', 'c0000000-0000-0000-0000-000000000001',
    'c1000000-0000-0000-0000-000000000001', 'quiz', 'Review for Ben',
    array['33333333-3333-3333-3333-333333333333']::uuid[], 10, true);
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$ begin
  assert not exists (select 1 from public.game_instances where id = '9a000000-0000-0000-0000-0000000000b1'),
    'a student the game is not for cannot see it';
  assert not exists (select 1 from public.get_game_for_play('9a000000-0000-0000-0000-0000000000b1')),
    'or load its questions';
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-0000000000b1') $q$, 'not found');
  perform pg_temp.expect_error($q$ select public.set_student_supports('c0000000-0000-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333', 2, true, true) $q$, 'only the class');
end $$;
reset role;

-- The teacher gives Ben double time, read-aloud and fewer choices.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$ begin
  perform public.set_student_supports('c0000000-0000-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333', 2, true, true);
  perform pg_temp.expect_error($q$ select public.set_student_supports('c0000000-0000-0000-0000-000000000001',
    '33333333-3333-3333-3333-333333333333', 3, false, false) $q$, 'violates check');
  assert (select count(*) from public.game_instances where id = '9a000000-0000-0000-0000-0000000000b1') = 1,
    'the teacher sees a game made for some students';
end $$;
reset role;

create temp table loop_play (session uuid);
grant all on loop_play to authenticated;
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare g record;
declare q3 jsonb;
declare s uuid;
begin
  select * into g from public.get_game_for_play('9a000000-0000-0000-0000-0000000000b1');
  assert g.time_limit_seconds = 20 and g.read_aloud, 'double time and read-aloud reach the game';
  select q into q3 from jsonb_array_elements(g.question_set -> 'questions') as q where q ->> 'id' = 'q3';
  assert q3 -> 'choices' = '["x", "z"]'::jsonb and q3 -> 'choiceIds' = '[0, 2]'::jsonb,
    'one wrong choice is taken away and the rest keep their original numbers, got ' || q3::text;
  assert (select count(*) from jsonb_array_elements(g.question_set -> 'questions') as q
    where q ? 'choiceIds') = 1, 'two-choice questions keep both choices';
  s := public.start_play('9a000000-0000-0000-0000-0000000000b1');
  insert into loop_play values (s);
  perform public.start_question(s, 'q3');
end $$;
reset role;
update public.play_question_starts set started_at = clock_timestamp() - interval '15 seconds'
  where session_id = (select session from loop_play);
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare r record;
begin
  -- Original index 2 is the right answer, even though it is shown second.
  select * into r from public.submit_answer((select session from loop_play), 'q3', 2, 15000);
  assert r.is_correct and r.recorded_index = 2, 'with double time, 15 s is still in time';
  assert r.points = 625, 'points use the longer 20 s window, got ' || r.points;
end $$;
reset role;

-- Learning that earns (chunk 3) -------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('99999999-9999-9999-9999-999999999999', 'ria@test', '{"full_name":"Ria Reviewer"}');
update public.profiles set role = 'student' where id = '99999999-9999-9999-9999-999999999999';
insert into public.class_members (class_id, student_id)
  values ('c0000000-0000-0000-0000-000000000001', '99999999-9999-9999-9999-999999999999');
create temp table review_play (session uuid);
grant all on review_play to authenticated;

-- Ria misses q1 and q3 in a scored play: they come back tomorrow, not today.
select pg_temp.act_as('99999999-9999-9999-9999-999999999999') \g /dev/null
set role authenticated;
do $$
declare s uuid := public.start_play('9a000000-0000-0000-0000-000000000002');
begin
  perform public.submit_answer(s, 'q1', 1);
  perform public.submit_answer(s, 'q2', 1);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  assert not exists (select 1 from public.todays_review()), 'nothing to review the same day';
  assert (select count(*) from public.review_items) = 2, 'both misses are in the review';
  perform pg_temp.expect_error(format('select public.finish_review(%L)', s), 'practice round');
end $$;
reset role;
-- A day later.
update public.review_items set due_on = current_date
  where student_id = '99999999-9999-9999-9999-999999999999';
select pg_temp.act_as('99999999-9999-9999-9999-999999999999') \g /dev/null
set role authenticated;
do $$
declare s uuid;
declare before integer := public.my_coin_balance();
begin
  assert (select string_agg(question_id, ',' order by question_id) from public.todays_review()) = 'q1,q3',
    'the two missed questions are due';
  s := public.start_play('9a000000-0000-0000-0000-000000000002', array['q1', 'q3']);
  insert into review_play values (s);
  perform public.submit_answer(s, 'q1', 0);
  perform public.submit_answer(s, 'q3', 0);
  perform public.finish_play(s);
  assert public.finish_review(s) = 5, 'one right review pays 5 coins';
  assert public.finish_review(s) = 0, 'finishing the same review again pays nothing';
  assert public.my_coin_balance() = before + 5;
  assert (select step = 1 and due_on = current_date + 3 from public.review_items where question_id = 'q1'),
    'a right review comes back in 3 days';
  assert (select step = 0 and due_on = current_date + 1 from public.review_items where question_id = 'q3'),
    'a wrong review comes back tomorrow';
end $$;
reset role;
-- The daily cap: 25 review coins already paid today, so another right review pays nothing.
insert into public.coin_ledger (student_id, amount, reason)
  values ('99999999-9999-9999-9999-999999999999', 20, 'review');
update public.review_items set due_on = current_date
  where student_id = '99999999-9999-9999-9999-999999999999' and question_id = 'q3';
select pg_temp.act_as('99999999-9999-9999-9999-999999999999') \g /dev/null
set role authenticated;
do $$
declare s uuid := public.start_play('9a000000-0000-0000-0000-000000000002', array['q3']);
begin
  perform public.submit_answer(s, 'q3', 2);
  perform public.finish_play(s);
  assert public.finish_review(s) = 0, 'no more than 25 review coins a day';
  assert (select step = 1 from public.review_items where question_id = 'q3'), 'but the question still moves on';
end $$;
reset role;

-- Cheers: once a day per item, never your own, only your class's.
select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$
declare bens uuid := (select id from public.class_reef_items('c0000000-0000-0000-0000-0000000000ef')
  where added_by = 'Ben' limit 1);
declare anas uuid := (select id from public.class_reef_items('c0000000-0000-0000-0000-0000000000ef')
  where mine limit 1);
begin
  assert public.cheer_reef_item(bens) = 1, 'a classmate cheers';
  assert public.cheer_reef_item(bens) = 1, 'once a day';
  assert (select cheers = 1 and cheered_today from public.class_reef_items('c0000000-0000-0000-0000-0000000000ef')
    where id = bens), 'the reef shows the cheer';
  perform pg_temp.expect_error(format('select public.cheer_reef_item(%L)', anas), 'own');
end $$;
reset role;
create temp table cheer_target as
  select id from public.reef_items where class_id = 'c0000000-0000-0000-0000-0000000000ef' limit 1;
grant all on cheer_target to authenticated;
select pg_temp.act_as('99999999-9999-9999-9999-999999999999') \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error(format('select public.cheer_reef_item(%L)', (select id from cheer_target)), 'your class');
end $$;
reset role;

-- The class reef goal: the teacher sets it; out-of-range goals are refused.
select pg_temp.act_as('11111111-1111-1111-1111-111111111111') \g /dev/null
set role authenticated;
do $$ begin
  update public.classes set reef_goal_stars = 2.5, reef_goal_reward = 'Extra recess', reef_goal_by = current_date + 7
    where id = 'c0000000-0000-0000-0000-000000000001';
  perform pg_temp.expect_error($q$ update public.classes set reef_goal_stars = 40
    where id = 'c0000000-0000-0000-0000-000000000001' $q$, 'violates check');
end $$;
reset role;

-- Study cards: only answered questions, only when answers are shown ------------------------
select pg_temp.act_as('33333333-3333-3333-3333-333333333333') \g /dev/null
set role authenticated;
do $$
declare cards text;
begin
  select string_agg(question_id || '=' || answer, ' | ') into cards
  from public.study_cards('9a000000-0000-0000-0000-000000000009');
  assert cards = 'w=sat | t=Mars | n=9/2 | m=2, 4 | o=1 → 5 → 9 | p=cat → kitten; dog → puppy',
    'study cards give each answered question''s right answer, got ' || coalesce(cards, 'none');
  assert (select count(*) from public.study_cards('9a000000-0000-0000-0000-00000000000a')) = 0,
    'no study cards when the teacher hides answers';
end $$;
reset role;

select pg_temp.act_as('22222222-2222-2222-2222-222222222222') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.study_cards('9a000000-0000-0000-0000-000000000009')) = 0,
    'no study cards for questions the student has not answered';
end $$;
reset role;

select pg_temp.act_as('44444444-4444-4444-4444-444444444444') \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.study_cards('9a000000-0000-0000-0000-000000000009')) = 0,
    'a stranger gets no study cards';
end $$;
reset role;

-- Worksheet drafts: teachers only; one at a time, 8 an hour, 20 a day, 10 a minute site-wide ----
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare
  left_today integer;
  allowance jsonb;
begin
  allowance := public.worksheet_draft_allowance();
  assert (allowance ->> 'allowed')::boolean and (allowance ->> 'leftToday')::integer = 20,
    'a fresh teacher may draft, 20 left today: ' || allowance;
  left_today := public.claim_worksheet_draft();
  assert left_today = 19, 'the first draft leaves 19, got ' || left_today;
  -- Still running (no finish yet): the next one waits.
  perform pg_temp.expect_error('select public.claim_worksheet_draft()', 'still being drafted');
  allowance := public.worksheet_draft_allowance();
  assert allowance ->> 'reason' = 'running' and (allowance ->> 'retryAfter')::integer between 1 and 120,
    'the allowance says a draft is running: ' || allowance;
  assert (select count(*) from public.worksheet_drafts) = 1, 'a teacher sees their own drafts';
  perform pg_temp.expect_error($q$ insert into public.worksheet_drafts default values $q$, 'row-level security');
  perform pg_temp.expect_error($q$ select public.finish_worksheet_draft('11111111-1111-1111-1111-111111111111') $q$, 'permission denied');
  perform pg_temp.expect_error($q$ select public.worksheet_draft_limits('11111111-1111-1111-1111-111111111111') $q$, 'permission denied');
end $$;
reset role;
-- The edge function finishes it; then the hour fills up (earlier drafts, finished).
set role service_role;
select public.finish_worksheet_draft(:teacher) \g /dev/null
reset role;
insert into public.worksheet_drafts (teacher_id, created_at, finished_at)
  select '11111111-1111-1111-1111-111111111111', now() - interval '50 minutes', now() - interval '50 minutes'
  from generate_series(1, 7);
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare allowance jsonb;
begin
  allowance := public.worksheet_draft_allowance();
  assert allowance ->> 'reason' = 'hour' and (allowance ->> 'leftThisHour')::integer = 0
    and (allowance ->> 'retryAfter')::integer between 500 and 700,
    '8 this hour: the next frees up when the oldest is an hour old: ' || allowance;
  perform pg_temp.expect_error('select public.claim_worksheet_draft()', 'worksheets an hour. try again in about 10 minutes');
end $$;
reset role;
-- Earlier in the day: 12 more make 20, the daily limit.
update public.worksheet_drafts set created_at = now() - interval '3 hours'
  where teacher_id = '11111111-1111-1111-1111-111111111111';
insert into public.worksheet_drafts (teacher_id, created_at, finished_at)
  select '11111111-1111-1111-1111-111111111111', now() - interval '20 hours', now() - interval '20 hours'
  from generate_series(1, 12);
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.claim_worksheet_draft()', 'daily worksheet limit reached (20 a day). try again in about 4 hours');
  assert (public.worksheet_draft_allowance() ->> 'leftToday')::integer = 0, 'none left today';
end $$;
reset role;
-- Site-wide: 10 drafts started in the last minute keep everyone else waiting.
\set busy '''67000000-0000-0000-0000-000000000067'''
insert into auth.users (id, email, raw_user_meta_data) values (:busy, 'busy@test', '{"full_name":"Bea Busy"}');
update public.profiles set role = 'teacher' where id = :busy;
insert into public.worksheet_drafts (teacher_id, created_at, finished_at)
  select '11111111-1111-1111-1111-111111111111', now() - interval '20 seconds', now()
  from generate_series(1, 10);
select pg_temp.act_as(:busy) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.claim_worksheet_draft()', 'lots of teachers are drafting');
end $$;
reset role;
delete from public.worksheet_drafts
  where teacher_id = '11111111-1111-1111-1111-111111111111' and created_at > now() - interval '1 minute';
select pg_temp.act_as(:busy) \g /dev/null
set role authenticated;
do $$ begin
  assert public.claim_worksheet_draft() = 19, 'once the minute is quiet, another teacher can draft';
end $$;
reset role;
delete from public.worksheet_drafts where teacher_id = '67000000-0000-0000-0000-000000000067';

select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error('select public.claim_worksheet_draft()', 'only teachers');
  assert (select count(*) from public.worksheet_drafts) = 0, 'a student sees no worksheet drafts';
end $$;
reset role;

-- Student names and data (student_privacy) ---------------------------------------------------
-- Zed and Yara are in Room 5; Yara has also left a play, an avatar and a second class.
insert into auth.users (id, email, raw_user_meta_data) values
  ('e1000000-0000-0000-0000-000000000001', 'z@test', '{"full_name":"Zed Rock"}'),
  ('e1000000-0000-0000-0000-000000000002', 'y@test', '{"full_name":"Yara   Long"}');
update public.profiles set role = 'student'
  where id in ('e1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002');
insert into public.classes (id, teacher_id, name, grade_level)
  values ('c0000000-0000-0000-0000-0000000000e1', :teacher, 'Room 9', 4);
insert into public.class_members (class_id, student_id) values
  (:klass, 'e1000000-0000-0000-0000-000000000001'),
  (:klass, 'e1000000-0000-0000-0000-000000000002'),
  ('c0000000-0000-0000-0000-0000000000e1', 'e1000000-0000-0000-0000-000000000002');
insert into public.student_avatars (student_id, species, colour, pattern)
  values ('e1000000-0000-0000-0000-000000000002', 'tang', '#112233', 'plain');
insert into public.play_sessions (game_instance_id, student_id, total)
  values (:untimed, 'e1000000-0000-0000-0000-000000000002', 3);

do $$ begin
  assert public.classmate_name('Yara   Long', false) = 'Yara L.', 'classmates see a first name and an initial';
  assert public.classmate_name('Ben', false) = 'Ben', 'a single name stays as it is';
  assert public.classmate_name(' ', false) = 'A classmate', 'an empty name shows as a classmate';
  assert public.classmate_name('Zed Rock', true) = 'A classmate', 'a flagged name is hidden';
end $$;

select pg_temp.act_as('e1000000-0000-0000-0000-000000000001') \g /dev/null
set role authenticated;
do $$ begin
  update public.profiles set display_name = '  Zed   R  ' where id = 'e1000000-0000-0000-0000-000000000001';
  assert (select display_name from public.profiles where id = 'e1000000-0000-0000-0000-000000000001') = 'Zed R',
    'a new name has its spaces tidied';
  perform pg_temp.expect_error($q$ update public.profiles set display_name = ' ' where id = 'e1000000-0000-0000-0000-000000000001' $q$, '1 to 40');
  perform pg_temp.expect_error($q$ update public.profiles set name_locked = false where id = 'e1000000-0000-0000-0000-000000000001' $q$, 'permission denied');
  perform pg_temp.expect_error($q$ select public.rename_student('e1000000-0000-0000-0000-000000000002', 'Bob') $q$, 'only this student');
  perform pg_temp.expect_error($q$ select public.delete_student_data('c0000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002') $q$, 'only the class');
end $$;
reset role;

select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  perform public.rename_student('e1000000-0000-0000-0000-000000000001', 'Zed');
  perform public.flag_student_name('e1000000-0000-0000-0000-000000000002', true);
  assert (select name_locked from public.profiles where id = 'e1000000-0000-0000-0000-000000000001'),
    'a name the teacher set is locked';
  assert (select name_flagged from public.profiles where id = 'e1000000-0000-0000-0000-000000000002'),
    'the teacher sees the flag on their roster';
  assert (select display_name from public.class_avatars('c0000000-0000-0000-0000-000000000001')
    where student_id = 'e1000000-0000-0000-0000-000000000002') = 'A classmate',
    'a flagged name is hidden in the reef world';
  perform pg_temp.expect_error($q$ select public.rename_student('e1000000-0000-0000-0000-000000000001', repeat('x', 41)) $q$, '1 to 40');
end $$;
reset role;

select pg_temp.act_as('e1000000-0000-0000-0000-000000000001') \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ update public.profiles set display_name = 'Zeddy' where id = 'e1000000-0000-0000-0000-000000000001' $q$, 'your teacher has set');
end $$;
reset role;

select pg_temp.act_as('e1000000-0000-0000-0000-000000000002') \g /dev/null
set role authenticated;
do $$ begin
  update public.profiles set display_name = 'Yara' where id = 'e1000000-0000-0000-0000-000000000002';
  assert not (select name_flagged from public.profiles where id = 'e1000000-0000-0000-0000-000000000002'),
    'choosing a new name clears the flag';
end $$;
reset role;

-- Deleting a student's data: from one class first, then the whole account once they're in no class.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert not public.delete_student_data('c0000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002'),
    'a student still in another class keeps their account';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.play_sessions where student_id = 'e1000000-0000-0000-0000-000000000002'),
    'their plays in the class are deleted';
  assert exists (select 1 from public.profiles where id = 'e1000000-0000-0000-0000-000000000002'),
    'their account stays while they are in another class';
end $$;
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  assert public.delete_student_data('c0000000-0000-0000-0000-0000000000e1', 'e1000000-0000-0000-0000-000000000002'),
    'removing them from their last class deletes the account';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where id = 'e1000000-0000-0000-0000-000000000002')
    and not exists (select 1 from public.student_avatars where student_id = 'e1000000-0000-0000-0000-000000000002'),
    'the account and everything in it are gone';
end $$;

-- Deleting your own account; retention.
select pg_temp.act_as('e1000000-0000-0000-0000-000000000001') \g /dev/null
set role authenticated;
select public.delete_my_account() \g /dev/null
reset role;
do $$ begin
  assert not exists (select 1 from public.profiles where id = 'e1000000-0000-0000-0000-000000000001'),
    'a deleted account has no profile left';
  assert not has_function_privilege('authenticated', 'public.purge_old_data()', 'execute'),
    'only the scheduler purges old data';
  insert into public.client_errors (user_id, message, created_at) values (null, 'old', now() - interval '91 days');
  perform public.purge_old_data();
  assert not exists (select 1 from public.client_errors where message = 'old'), 'old error reports are purged';
end $$;

-- Limits on repeated attempts (abuse_limits) ---------------------------------------------------
-- Ten wrong class codes in 15 minutes, then even a right code is refused for a while.
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  for i in 1..10 loop
    assert (select id from public.join_class('WRONG' || i)) is null, 'a wrong code joins nothing';
  end loop;
  perform pg_temp.expect_error(format('select public.join_class(%L)', current_setting('test.room6')), 'too many tries');
  perform pg_temp.expect_error('select count(*) from public.join_attempts', 'permission denied');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.join_attempts where student_id = '22222222-2222-2222-2222-222222222222') = 10,
    'each wrong code is recorded, got ' || (select count(*) from public.join_attempts);
  -- Attempts older than 15 minutes stop counting.
  update public.join_attempts set tried_at = now() - interval '20 minutes';
end $$;
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  assert (select name from public.join_class(current_setting('test.room6'))) = 'Room 6',
    'joining works again once the wrong tries are old';
end $$;
reset role;

-- Error reports: 30 an hour per user; more are dropped without an error.
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  for i in 1..35 loop insert into public.client_errors (message) values ('Spam ' || i); end loop;
end $$;
reset role;
do $$ begin
  -- Ana's earlier report counts too.
  assert (select count(*) from public.client_errors where user_id = '22222222-2222-2222-2222-222222222222') = 30,
    'only 30 reports an hour are kept, got '
      || (select count(*) from public.client_errors where user_id = '22222222-2222-2222-2222-222222222222');
end $$;

-- A failed worksheet draft is given back by the edge function (service role), never by the teacher.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.release_worksheet_draft('11111111-1111-1111-1111-111111111111') $q$, 'permission denied');
end $$;
reset role;
-- A draft that just failed (the day already has 20 older ones).
insert into public.worksheet_drafts (teacher_id) values (:teacher);
set role service_role;
select public.release_worksheet_draft(:teacher) \g /dev/null
reset role;
do $$ begin
  assert (select count(*) from public.worksheet_drafts where teacher_id = '11111111-1111-1111-1111-111111111111') = 20,
    'a released draft no longer counts toward the day';
  assert not exists (select 1 from public.worksheet_drafts
    where teacher_id = '11111111-1111-1111-1111-111111111111' and created_at > now() - interval '1 minute'),
    'the release took the failed draft, not an older one';
end $$;

-- Set labels and the teacher question bank ---------------------------------------------------
\set tom '''66666666-6666-6666-6666-666666666666'''
\set labelled '''c1000000-0000-0000-0000-0000000000d1'''
insert into auth.users (id, email, raw_user_meta_data) values (:tom, 'tom@test', '{"full_name":"Tom Other"}');
update public.profiles set role = 'teacher' where id = :tom;
insert into public.game_content (id, teacher_id, title, question_set) values (:labelled, :teacher, 'Labelled',
  '{"version":1,"title":"Labelled","gradeLevel":3,"questions":[{"id":"l1","prompt":"a","choices":["x","y"],"answerIndex":0}]}');

select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare
  new_id uuid;
begin
  perform public.label_question_set('c1000000-0000-0000-0000-0000000000d1', 'math', array['fractions', 'unit 3']);
  assert (select subject = 'math' and tags = array['fractions', 'unit 3'] from public.game_content
    where id = 'c1000000-0000-0000-0000-0000000000d1'), 'labels saved';
  perform pg_temp.expect_error($q$ select public.label_question_set('c1000000-0000-0000-0000-0000000000d1', 'art', null) $q$, 'game_content_subject_check');
  perform pg_temp.expect_error($q$ select public.label_question_set('c1000000-0000-0000-0000-0000000000d1', null,
    array['a','b','c','d','e','f']) $q$, 'game_content_tags_check');
  perform pg_temp.expect_error($q$ select public.label_question_set('c1000000-0000-0000-0000-0000000000d1', null,
    array[' padded']) $q$, 'game_content_tags_check');
end $$;
reset role;

-- A played set keeps its labels when saving makes a new version.
insert into public.play_sessions (game_instance_id, student_id, total, content_id)
  values (:untimed, :ana, 1, :labelled);
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare
  new_id uuid;
begin
  new_id := public.save_question_set('c1000000-0000-0000-0000-0000000000d1', 'Labelled 2',
    '{"version":1,"title":"Labelled 2","gradeLevel":3,"questions":[{"id":"l2","prompt":"b","choices":["x","y"],"answerIndex":1}]}');
  assert new_id <> 'c1000000-0000-0000-0000-0000000000d1', 'a played set gets a new version';
  assert (select subject = 'math' and tags = array['fractions', 'unit 3'] from public.game_content where id = new_id),
    'the new version keeps the labels';
  perform pg_temp.expect_error($q$ select public.label_question_set('c1000000-0000-0000-0000-0000000000d1', 'math', null) $q$,
    'not found');
end $$;
reset role;

select pg_temp.act_as(:tom) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.label_question_set('c1000000-0000-0000-0000-000000000001', 'math', null) $q$,
    'not found');
end $$;
reset role;

-- Saving, sharing and reading saved questions.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  insert into public.teacher_questions (question, grade_level, subject, tags)
    values ('{"id":"m1","prompt":"Mine only","choices":["a","b"],"answerIndex":0}', 3, 'math', '{}');
  insert into public.teacher_questions (question, grade_level, subject, tags, shared)
    values ('{"id":"s1","prompt":"Shared one","choices":["a","b"],"answerIndex":1}', 3, 'science', array['rocks'], true);
  assert (select count(*) from public.teacher_questions) = 2, 'a teacher reads their own questions';
  update public.teacher_questions set tags = array['mine'] where question ->> 'prompt' = 'Mine only';
  assert (select tags = array['mine'] from public.teacher_questions where question ->> 'prompt' = 'Mine only'),
    'a teacher relabels their question';
  perform pg_temp.expect_error($q$ update public.teacher_questions set question = '{"prompt":"x"}' $q$, 'permission denied');
  perform pg_temp.expect_error($q$ insert into public.teacher_questions (question) values ('{"prompt":""}') $q$,
    'teacher_questions_question_check');
  perform pg_temp.expect_error($q$ insert into public.teacher_questions (teacher_id, question)
    values ('66666666-6666-6666-6666-666666666666', '{"prompt":"x"}') $q$, 'row-level security');
end $$;
reset role;

select pg_temp.act_as(:tom) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.teacher_questions) = 1
    and (select question ->> 'prompt' from public.teacher_questions) = 'Shared one',
    'another teacher reads only the shared question';
  update public.teacher_questions set shared = false;
  delete from public.teacher_questions;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.teacher_questions where shared) = 1,
    'another teacher can''t unshare or delete someone else''s question';
end $$;

-- AI worksheet drafts: a saved question records where it came from; the call log is service-only.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  insert into public.teacher_questions (question, grade_level, subject, tags, source)
    values ('{"id":"a1","prompt":"Drafted from a worksheet","choices":["a","b"],"answerIndex":0}', 4, 'science', '{}', 'ai');
  assert (select source from public.teacher_questions where question ->> 'prompt' = 'Drafted from a worksheet') = 'ai',
    'a question drafted by AI is saved as source ai';
  assert (select source from public.teacher_questions where question ->> 'prompt' = 'Mine only') = 'teacher',
    'a question saved without a source counts as the teacher''s own';
  perform pg_temp.expect_error($q$ insert into public.teacher_questions (question, source)
    values ('{"prompt":"x"}', 'robot') $q$, 'teacher_questions_source_check');
  perform pg_temp.expect_error($q$ update public.teacher_questions set source = 'teacher' $q$, 'permission denied');
  perform pg_temp.expect_error($q$ select count(*) from public.ai_calls $q$, 'permission denied');
  perform pg_temp.expect_error($q$ insert into public.ai_calls (provider, model, outcome, duration_ms)
    values ('gemini', 'x', 'ok', 1) $q$, 'permission denied');
end $$;
reset role;
do $$ begin
  -- As the service role does (the function's own client): log calls, and the purge keeps 180 days.
  insert into public.ai_calls (provider, model, template, outcome, http_status, duration_ms, questions, input_tokens, output_tokens)
    values ('gemini', 'gemini-flash-latest', 'fish-catch', 'ok', 200, 2300, 10, 1200, 900),
           ('groq', 'openai/gpt-oss-120b', null, 'busy', 429, 150, null, null, null);
  insert into public.ai_calls (created_at, provider, model, outcome, duration_ms)
    values (now() - interval '200 days', 'groq', 'old', 'ok', 1);
  perform pg_temp.expect_error($q$ insert into public.ai_calls (provider, model, outcome, duration_ms)
    values ('gemini', 'x', 'great', 1) $q$, 'ai_calls_outcome_check');
  perform public.purge_old_data();
  assert (select count(*) from public.ai_calls) = 2, 'the purge removes calls older than 180 days and keeps the rest';
  delete from public.ai_calls;
end $$;

select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.teacher_questions) = 0, 'students never read saved questions (answer keys)';
  perform pg_temp.expect_error($q$ insert into public.teacher_questions (question) values ('{"prompt":"x"}') $q$,
    'row-level security');
end $$;
reset role;

set role anon;
do $$ begin
  perform pg_temp.expect_error('select count(*) from public.teacher_questions', 'permission denied');
end $$;
reset role;

-- Deleting a teacher removes their saved questions.
do $$ begin
  insert into public.teacher_questions (teacher_id, question) values ('66666666-6666-6666-6666-666666666666', '{"prompt":"x"}');
  delete from auth.users where id = '66666666-6666-6666-6666-666666666666';
  assert not exists (select 1 from public.teacher_questions where teacher_id = '66666666-6666-6666-6666-666666666666'),
    'saved questions go with the teacher';
end $$;

-- Slow-mo: 3 right in a row in a timed game gives the next question 1.5x the time --------------
insert into public.game_content (id, teacher_id, title, question_set) values ('c4000000-0000-0000-0000-000000000004', :teacher, 'Four',
  '{"version":1,"title":"Four","gradeLevel":3,"questions":[
    {"id":"q1","prompt":"a","choices":["x","y"],"answerIndex":0},
    {"id":"q2","prompt":"b","choices":["x","y"],"answerIndex":0},
    {"id":"q3","prompt":"c","choices":["x","y"],"answerIndex":0},
    {"id":"q4","prompt":"d","choices":["x","y"],"answerIndex":0}]}');
insert into public.game_instances (id, class_id, content_id, template, title, speed_bonus, time_limit_seconds)
  values ('9a000000-0000-0000-0000-000000000044', :klass, 'c4000000-0000-0000-0000-000000000004', 'fish-catch', 'Four', true, 10);
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000044');
  r record;
begin
  select * into r from public.submit_answer(s, 'q1', 0, 0);
  assert not r.slowmo, 'one right answer earns no slow-mo';
  perform public.submit_answer(s, 'q2', 0, 0);
  select * into r from public.submit_answer(s, 'q3', 0, 0);
  assert r.slowmo, 'three right in a row earn slow-mo';
  select * into r from public.submit_answer(s, 'q3', 1, 0);
  assert r.slowmo, 'a retry returns the slow-mo state';
  -- 10 s into a slowed 15 s window: 1000 * (1 - (10/15) / 2) = 667, where 10 s would give 500.
  select * into r from public.submit_answer(s, 'q4', 0, 10000);
  assert r.points = 667 and not r.slowmo, 'the slowed question uses the longer window, got ' || r.points;
end $$;
do $$
declare
  s uuid := public.start_play('9a000000-0000-0000-0000-000000000002');
  r record;
begin
  perform public.submit_answer(s, 'q1', 1, null);
  perform public.submit_answer(s, 'q2', 0, null);
  select * into r from public.submit_answer(s, 'q3', 2, null);
  assert not r.slowmo, 'untimed games have no slow-mo';
end $$;
reset role;

-- Availability window and attempt limit (practice is never limited) --------------------------------
update public.game_instances set max_attempts = (
  select count(*) from public.play_sessions ps
  where ps.game_instance_id = '9a000000-0000-0000-0000-000000000001' and ps.student_id = :ana
    and ps.practice_ids is null and ps.completed_at is not null
) where id = '9a000000-0000-0000-0000-000000000001';
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000001') $q$, 'no tries left');
  perform public.start_play('9a000000-0000-0000-0000-000000000001', array['q1']);
end $$;
reset role;
update public.game_instances set max_attempts = null, opens_at = now() + interval '1 day'
where id = '9a000000-0000-0000-0000-000000000001';
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000001') $q$, 'not open yet');
end $$;
reset role;
update public.game_instances set opens_at = null, closes_at = now() - interval '1 minute'
where id = '9a000000-0000-0000-0000-000000000001';
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000001') $q$, 'is closed');
  perform public.start_play('9a000000-0000-0000-0000-000000000001', array['q1']);
end $$;
reset role;
update public.game_instances set closes_at = null where id = '9a000000-0000-0000-0000-000000000001';
do $$ begin
  perform pg_temp.expect_error($q$ update public.game_instances set opens_at = now(), closes_at = now() - interval '1 day' where id = '9a000000-0000-0000-0000-000000000001' $q$, 'game_instances_window');
  perform pg_temp.expect_error($q$ update public.game_instances set max_attempts = 0 where id = '9a000000-0000-0000-0000-000000000001' $q$, 'game_instances_max_attempts');
end $$;

-- Two plays started together can't both finish past the limit (checked again as a play finishes).
update public.game_instances set max_attempts = 1 + (
  select count(*) from public.play_sessions ps
  where ps.game_instance_id = '9a000000-0000-0000-0000-000000000001' and ps.student_id = :ana
    and ps.practice_ids is null and ps.completed_at is not null
) where id = '9a000000-0000-0000-0000-000000000001';
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  a uuid := public.start_play('9a000000-0000-0000-0000-000000000001');
  b uuid := public.start_play('9a000000-0000-0000-0000-000000000001');
begin
  perform public.finish_play(a);
  perform pg_temp.expect_error(format('select public.finish_play(%L)', b), 'no tries left');
  perform public.finish_play(public.start_play('9a000000-0000-0000-0000-000000000001', array['q1']));
end $$;
reset role;
update public.game_instances set max_attempts = null where id = '9a000000-0000-0000-0000-000000000001';

-- Puffer Launch: a teacher creates the game (as the app does, through RLS), a student plays it ----
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
insert into public.game_instances (id, class_id, content_id, template, title, time_limit_seconds)
  values ('9a000000-0000-0000-0000-0000000000f1', :klass, :content, 'puffer-launch', 'Puffer', 30);
reset role;
select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$
declare
  g record;
  s uuid;
  r record;
  done public.play_sessions;
begin
  select * into g from public.get_game_for_play('9a000000-0000-0000-0000-0000000000f1');
  assert g.template = 'puffer-launch', 'a student should load the Puffer Launch game';
  s := public.start_play('9a000000-0000-0000-0000-0000000000f1');
  select * into r from public.submit_answer(s, 'q1', 0, 900);
  assert r.is_correct, 'a right answer in Puffer Launch should be graded right';
  select * into r from public.submit_answer(s, 'q2', 0, 900);
  assert not r.is_correct and r.correct_index = 1, 'a wrong answer should reveal the right one';
  select * into r from public.submit_answer(s, 'q3', -1, 30000);
  assert not r.is_correct, 'a timeout is a wrong answer';
  done := public.finish_play(s);
  assert done.score = 1 and done.total = 3, 'Puffer Launch finish_play totals wrong';
end $$;
reset role;

-- RLS helpers are for signed-in users only (security advisor) -----------------------------------
do $$ begin
  assert not has_function_privilege('anon', 'public.in_class(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.is_my_student(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.is_teacher()', 'execute')
    and not has_function_privilege('anon', 'public.teaches_class(uuid)', 'execute'),
    'signed-out users must not call the RLS helpers';
  assert has_function_privilege('authenticated', 'public.in_class(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.is_teacher()', 'execute'),
    'signed-in users still need the RLS helpers for policies';
end $$;

-- game_is_mine() is only for the security-definer functions that run as the owner.
do $$ begin
  assert not has_function_privilege('authenticated', 'public.game_is_mine(uuid)', 'execute'),
    'signed-in users must not call game_is_mine directly';
end $$;

-- Teacher invites (#128, D1): a new account needs an invite code to become a teacher ------------
\set dan '''77777777-7777-7777-7777-777777777771'''
\set gil '''77777777-7777-7777-7777-777777777772'''
\set fay '''77777777-7777-7777-7777-777777777773'''
\set eve '''77777777-7777-7777-7777-777777777774'''
insert into auth.users (id, email, raw_user_meta_data) values
  (:dan, 'dan@test', '{"full_name":"Dan"}'), (:gil, 'gil@test', '{"full_name":"Gil"}'),
  (:fay, 'fay@test', '{"full_name":"Fay"}'), (:eve, 'eve@test', '{"full_name":"Eve"}');
create temp table invite_code (code text);
grant all on invite_code to authenticated;

-- Tina (a teacher) makes a code; it's 8 characters with no look-alikes.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
insert into invite_code select public.create_teacher_invite();
do $$ begin
  assert (select code from invite_code) ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$', 'invite codes are 8 clear characters';
  assert (select count(*) from public.teacher_invites) = 1, 'a teacher sees the invite they made';
  perform pg_temp.expect_error($q$ insert into public.teacher_invites (code, created_by) values ('X', auth.uid()) $q$,
    'permission denied');
  perform pg_temp.expect_error($q$ select public.set_my_role('student') $q$, 'already set');
end $$;
reset role;

-- Dan: no code or a wrong code gets nothing; the real code (any case, spaces) makes him a teacher.
select pg_temp.act_as(:dan) \g /dev/null
set role authenticated;
do $$ begin
  assert (select id from public.set_my_role('teacher')) is null, 'no code, no teacher role';
  assert (select id from public.set_my_role('teacher', 'ABCDEFGH')) is null, 'a wrong code gets nothing';
  assert (select role from public.profiles where id = auth.uid()) is null, 'the role stays unset after a wrong code';
  assert (select role from public.set_my_role('teacher', '  ' || lower((select code from invite_code)) || ' '))
    = 'teacher', 'a valid invite code makes a teacher';
  perform pg_temp.expect_error($q$ select public.set_my_role('student') $q$, 'already set');
end $$;
reset role;
do $$ begin
  assert (select used_by from public.teacher_invites where code = (select code from invite_code))
    = '77777777-7777-7777-7777-777777777771', 'the invite records who used it';
  assert (select count(*) from public.invite_attempts where user_id = '77777777-7777-7777-7777-777777777771') = 2,
    'both wrong tries were recorded';
end $$;

-- Gil: the same code again gets nothing (one use only). Choosing student needs no code.
select pg_temp.act_as(:gil) \g /dev/null
set role authenticated;
do $$ begin
  assert (select id from public.set_my_role('teacher', (select code from invite_code))) is null,
    'an invite code works once';
  assert (select role from public.set_my_role('student')) = 'student', 'students need no code';
  perform pg_temp.expect_error($q$ select public.create_teacher_invite() $q$, 'Only teachers');
  assert (select count(*) from public.teacher_invites) = 0, 'students read no invites';
end $$;
reset role;

-- Fay: an expired code gets nothing.
insert into public.teacher_invites (code, created_by, expires_at)
  values ('EXPRD234', :teacher, now() - interval '1 minute');
select pg_temp.act_as(:fay) \g /dev/null
set role authenticated;
do $$ begin
  assert (select id from public.set_my_role('teacher', 'EXPRD234')) is null, 'an expired code gets nothing';
end $$;
reset role;

-- Eve: 10 wrong codes in 15 minutes, then even a good code is refused until later.
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
truncate invite_code;
insert into invite_code select public.create_teacher_invite();
reset role;
select pg_temp.act_as(:eve) \g /dev/null
set role authenticated;
do $$ begin
  for i in 1..10 loop
    assert (select id from public.set_my_role('teacher', 'WRONG' || i)) is null, 'wrong code';
  end loop;
  perform pg_temp.expect_error(
    format('select public.set_my_role(%L, %L)', 'teacher', (select code from invite_code)), 'Too many tries');
  assert (select role from public.profiles where id = auth.uid()) is null, 'the limit leaves the role unset';
end $$;
reset role;

-- Each teacher sees only their own invites; at most 10 open at once; existing teachers keep the role.
select pg_temp.act_as(:dan) \g /dev/null
set role authenticated;
select public.create_teacher_invite() \g /dev/null
do $$ begin
  assert (select count(*) from public.teacher_invites) = 1, 'Dan sees only his own invite';
end $$;
reset role;
select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  -- Tina has one open (Eve couldn't use it), one used and one expired.
  assert (select count(*) from public.teacher_invites) = 3, 'Tina sees only her own invites';
  for i in 1..9 loop perform public.create_teacher_invite(); end loop;
  perform pg_temp.expect_error($q$ select public.create_teacher_invite() $q$, 'open invites');
end $$;
reset role;
do $$ begin
  assert (select role from public.profiles where id = '11111111-1111-1111-1111-111111111111') = 'teacher',
    'an existing teacher keeps the role';
  assert not has_function_privilege('anon', 'public.create_teacher_invite()', 'execute')
    and not has_function_privilege('anon', 'public.set_my_role(public.user_role, text)', 'execute'),
    'signed-out users can''t make invites or pick a role';
  assert not has_table_privilege('authenticated', 'public.invite_attempts', 'select'),
    'nobody reads the wrong-code log through the API';
end $$;

-- Folders, archiving and walkthroughs (folders_archive_tours) ------------------------------------------------
-- Everything below rolls back, so the rows above stay as the other checks left them.
\set klass2 '''c0000000-0000-0000-0000-0000000000f2'''
\set stranger '''77777777-7777-7777-7777-7777777777f1'''
insert into auth.users (id, email, raw_user_meta_data) values (:stranger, 'stranger@test', '{"full_name":"Sid"}');
update public.profiles set role = 'teacher' where id = :stranger;
insert into public.classes (id, teacher_id, name, grade_level) values (:klass2, :stranger, 'Other room', 4);
insert into public.game_folders (id, class_id, name) values ('f0f00000-0000-0000-0000-0000000000f2', :klass2, 'Theirs');

select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$
declare
  folder uuid;
begin
  insert into public.game_folders (class_id, name) values ('c0000000-0000-0000-0000-000000000001', 'Unit 1') returning id into folder;
  update public.game_instances set folder_id = folder where id = '9a000000-0000-0000-0000-000000000001';
  assert (select folder_id from public.game_instances where id = '9a000000-0000-0000-0000-000000000001') = folder, 'a game goes in a folder';
  perform pg_temp.expect_error($q$ insert into public.game_folders (class_id, name)
    values ('c0000000-0000-0000-0000-000000000001', ' unit 1 ') $q$, 'duplicate key');
  perform pg_temp.expect_error($q$ insert into public.game_folders (class_id, name)
    values ('c0000000-0000-0000-0000-0000000000f2', 'Mine now') $q$, 'row-level security');
  perform pg_temp.expect_error($q$ update public.game_instances set folder_id = 'f0f00000-0000-0000-0000-0000000000f2'
    where id = '9a000000-0000-0000-0000-000000000001' $q$, 'foreign key');
  assert not exists (select 1 from public.game_folders where name = 'Theirs'), 'a teacher can''t see another class''s folders';
  update public.game_instances set archived_at = now() where id = '9a000000-0000-0000-0000-000000000002';
end $$;
reset role;

select pg_temp.act_as(:ana) \g /dev/null
set role authenticated;
do $$ begin
  assert (select count(*) from public.game_folders) = 1, 'students read their class''s folders';
  perform pg_temp.expect_error($q$ insert into public.game_folders (class_id, name)
    values ('c0000000-0000-0000-0000-000000000001', 'Nope') $q$, 'row-level security');
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000002') $q$, 'put this game away');
  -- Practice of missed questions still works, as for a closed game.
  perform public.start_play('9a000000-0000-0000-0000-000000000002', array['q1']);
  assert (select count(*) from public.my_class_teachers()) = (select count(*) from public.class_members where student_id = auth.uid())
    and (select teacher_name from public.my_class_teachers() where class_id = 'c0000000-0000-0000-0000-000000000001') = 'Tina Teacher',
    'students see the names of their own classes'' teachers';
  perform public.mark_tour_seen('student');
  perform public.mark_tour_seen('student');
  assert (select tours_seen from public.profiles where id = auth.uid()) = array['student'], 'the walkthrough is remembered once';
  perform pg_temp.expect_error($q$ select public.mark_tour_seen('anything') $q$, 'check constraint');
end $$;
reset role;

select pg_temp.act_as(:teacher) \g /dev/null
set role authenticated;
do $$ begin
  delete from public.game_folders where name = 'Unit 1';
  assert (select folder_id is null and class_id is not null from public.game_instances
    where id = '9a000000-0000-0000-0000-000000000001'), 'deleting a folder keeps its games';
  update public.game_instances set archived_at = null where id = '9a000000-0000-0000-0000-000000000002';
end $$;
reset role;

-- Admins (admin) -------------------------------------------------------------------------------------------
\set boss '''88888888-8888-8888-8888-888888888801'''
\set fake '''88888888-8888-8888-8888-888888888802'''
insert into public.admins (email) values ('boss@test'), ('fake@test');
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at) values
  (:boss, 'Boss@test', '{"full_name":"Bo Boss"}', '{"provider":"google","providers":["google"]}', now()),
  -- The right address, but a password sign-up: not an admin.
  (:fake, 'fake@test', '{"full_name":"Fay Fake"}', '{"provider":"email","providers":["email"]}', now());

-- Nobody else is one, and every admin function says so.
do $$
declare
  who uuid;
  f record;
  args text;
begin
  foreach who in array array['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
    '88888888-8888-8888-8888-888888888802']::uuid[] loop
    perform pg_temp.act_as(who);
    set local role authenticated;
    assert not public.is_admin(), 'not an admin';
    perform pg_temp.expect_error('select * from public.admins', 'permission denied');
    perform pg_temp.expect_error('select * from public.admin_log', 'permission denied');
    for f in
      select p.proname, p.pronargs, p.oid from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.proname like 'admin\_%' and p.proname <> 'admin_check'
    loop
      select coalesce(string_agg('null::' || t::regtype, ', '), '') into args
        from unnest((select proargtypes::oid[] from pg_proc where oid = f.oid)) t;
      perform pg_temp.expect_error(format('select * from public.%I(%s)', f.proname, args), 'Only admins');
    end loop;
    reset role;
  end loop;
end $$;
do $$ begin
  assert not has_function_privilege('anon', 'public.admin_people(text, text, integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.is_admin_account(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'public.admin_check(text, text, uuid)', 'execute'),
    'admin helpers are private';
end $$;

select pg_temp.act_as(:boss) \g /dev/null
set role authenticated;
do $$
declare
  boss constant uuid := '88888888-8888-8888-8888-888888888801';
  tina constant uuid := '11111111-1111-1111-1111-111111111111';
  ana constant uuid := '22222222-2222-2222-2222-222222222222';
  sid constant uuid := '77777777-7777-7777-7777-7777777777f1';
  room constant uuid := 'c0000000-0000-0000-0000-000000000001';
  other constant uuid := 'c0000000-0000-0000-0000-0000000000f2';
  n integer;
begin
  assert public.is_admin(), 'a listed Google account is an admin, whatever the capitals';
  assert (public.admin_overview() ->> 'students')::integer >= 2, 'the overview counts students';
  assert (select email from public.admin_people('ana perez')) = 'a@test', 'people are found by name';
  assert (select role from public.admin_people('t@test', 'teacher') where id = tina) = 'teacher', 'and by email and role';
  assert (select teacher_name from public.admin_classes('room 5') where id = room) = 'Tina Teacher', 'classes are found by name';
  select count(*) into n from public.admin_class_students(room);
  perform public.admin_remove_student(room, ana);
  assert (select count(*) from public.admin_class_students(room)) = n - 1, 'an admin takes a student out of a class';
  perform public.admin_add_student(room, ana);
  assert (select count(*) from public.admin_class_students(room)) = n, 'and puts them back';
  perform pg_temp.expect_error(format('select public.admin_add_student(%L, %L)', room, tina), 'Only a student');

  -- Roles: an admin moves between the sides; a teacher with classes can't be made a student.
  perform public.admin_set_role(boss, 'teacher');
  perform public.admin_set_role(boss, 'student');
  perform pg_temp.expect_error(format('select public.admin_set_role(%L, %L)', tina, 'student'), 'teach a class');
  perform pg_temp.expect_error(format('select public.admin_set_role(%L, %L)', ana, 'teacher'), 'Take them out');
  perform pg_temp.expect_error(format('select public.admin_delete_person(%L)', boss), 'can''t be deleted');

  -- The same class keeps its teacher; a student can't be given one.
  perform public.admin_update_class(other, ' Sid''s room ', 5::smallint, sid);
  assert (select name from public.admin_classes('sid''s room')) = 'Sid''s room', 'a class is renamed';
  perform pg_temp.expect_error(format('select public.admin_update_class(%L, %L, 5::smallint, %L)', other, 'x', ana), 'Choose a teacher');
  assert jsonb_array_length(public.admin_overview() -> 'log') > 0, 'what admins do is recorded';
end $$;
reset role;

-- Giving a class away takes its question sets along; one used elsewhere is copied, not taken.
begin;
insert into public.classes (id, teacher_id, name, grade_level)
  values ('c0000000-0000-0000-0000-0000000000f3', :teacher, 'Second room', 3);
insert into public.game_instances (class_id, content_id, template, title)
  values ('c0000000-0000-0000-0000-0000000000f3', :content, 'quiz', 'Shared set');
select pg_temp.act_as(:boss) \g /dev/null
set role authenticated;
select public.admin_update_class('c0000000-0000-0000-0000-0000000000f3', 'Second room', 3::smallint, :stranger) \g /dev/null
reset role;
do $$ begin
  assert (select c.teacher_id from public.game_instances g join public.game_content c on c.id = g.content_id
    where g.class_id = 'c0000000-0000-0000-0000-0000000000f3') = '77777777-7777-7777-7777-7777777777f1',
    'the new teacher owns the class''s question set';
  assert (select teacher_id from public.game_content where id = 'c1000000-0000-0000-0000-000000000001')
    = '11111111-1111-1111-1111-111111111111', 'the first teacher keeps the set their other class uses';
end $$;
rollback;

-- View as: the header makes one request run as that person, for admins only. Students are read-only.
create function pg_temp.view_as(who uuid) returns void language plpgsql as $$
begin
  perform set_config('request.headers', json_build_object('x-koral-view-as', who)::text, true);
  perform public.api_pre_request();
end $$;
begin;
select pg_temp.act_as(:boss) \g /dev/null
set local role authenticated;
select pg_temp.view_as(:teacher) \g /dev/null
do $$ begin
  assert public.who_am_i() = '11111111-1111-1111-1111-111111111111', 'the request runs as the teacher';
  assert not public.is_admin(), 'and not as an admin any more';
  assert (select count(*) from public.classes where id = 'c0000000-0000-0000-0000-0000000000f2') = 0, 'only what they can see';
  update public.classes set name = 'Room 5 fixed' where id = 'c0000000-0000-0000-0000-000000000001';
  assert found, 'an admin can fix things as the teacher';
end $$;
rollback;
begin;
select pg_temp.act_as(:boss) \g /dev/null
set local role authenticated;
select pg_temp.view_as(:ana) \g /dev/null
do $$ begin
  assert public.who_am_i() = '22222222-2222-2222-2222-222222222222', 'the request runs as the student';
  assert (select count(*) from public.profiles) = 1, 'and reads what the student can read';
  perform pg_temp.expect_error($q$ select public.start_play('9a000000-0000-0000-0000-000000000001') $q$, 'read-only transaction');
  perform pg_temp.expect_error($q$ select public.mark_tour_seen('teacher') $q$, 'read-only transaction');
  -- What the student's pages load still loads.
  perform public.todays_review();
  perform public.my_coin_balance();
  perform public.my_class_teachers();
  perform public.class_reef('c0000000-0000-0000-0000-000000000001');
  perform public.class_reef_items('c0000000-0000-0000-0000-000000000001');
  perform public.class_avatars('c0000000-0000-0000-0000-000000000001');
  perform public.class_goal_progress('c0000000-0000-0000-0000-000000000001');
  perform public.study_cards('9a000000-0000-0000-0000-000000000001');
end $$;
rollback;
begin;
select pg_temp.act_as(:teacher) \g /dev/null
set local role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select pg_temp.view_as('22222222-2222-2222-2222-222222222222') $q$, 'Only admins');
  perform set_config('request.headers', '{"accept":"*/*"}', true);
  perform public.api_pre_request();
  assert public.who_am_i() = '11111111-1111-1111-1111-111111111111', 'without the header nothing changes';
end $$;
rollback;
begin;
select pg_temp.act_as(:boss) \g /dev/null
set local role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select pg_temp.view_as('88888888-8888-8888-8888-888888888801') $q$, 'can''t view as');
  perform set_config('request.path', '/rpc/delete_my_account', true);
  perform pg_temp.expect_error($q$ select pg_temp.view_as('11111111-1111-1111-1111-111111111111') $q$, 'admin page');
end $$;
rollback;

-- Playing while viewing as a student: the admin gets the answers as themselves; nobody else does.
begin;
select pg_temp.act_as(:boss) \g /dev/null
set local role authenticated;
do $$ begin
  assert public.admin_game_questions('9a000000-0000-0000-0000-000000000001') -> 'questions' -> 0 ->> 'answerIndex' is not null,
    'an admin gets a game''s questions with their answers';
  assert public.admin_game_questions('00000000-0000-0000-0000-000000000000') is null, 'and nothing for no game';
end $$;
select pg_temp.view_as(:ana) \g /dev/null
do $$ begin
  perform pg_temp.expect_error($q$ select public.admin_game_questions('9a000000-0000-0000-0000-000000000001') $q$, 'Only admins');
end $$;
rollback;
begin;
select pg_temp.act_as(:ana) \g /dev/null
set local role authenticated;
do $$ begin
  perform pg_temp.expect_error($q$ select public.admin_game_questions('9a000000-0000-0000-0000-000000000001') $q$, 'Only admins');
end $$;
select pg_temp.act_as(:teacher) \g /dev/null
do $$ begin
  perform pg_temp.expect_error($q$ select public.admin_game_questions('9a000000-0000-0000-0000-000000000001') $q$, 'Only admins');
end $$;
rollback;

-- Deleting: a class, then a person (their log entries keep no name).
select pg_temp.act_as(:boss) \g /dev/null
set role authenticated;
select public.admin_delete_class(:klass2) \g /dev/null
select public.admin_rename_person(:stranger, 'Sid Two') \g /dev/null
select public.admin_delete_person(:stranger) \g /dev/null
reset role;
do $$ begin
  assert not exists (select 1 from public.profiles where id = '77777777-7777-7777-7777-7777777777f1'), 'the account is gone';
  assert not exists (select 1 from public.classes where id = 'c0000000-0000-0000-0000-0000000000f2'), 'the class is gone';
  assert not exists (select 1 from public.admin_log where detail like '%Sid%' and action <> 'deleted class'), 'the log names nobody';
end $$;

-- Marking games (game_marks): teachers pin, label and mark done; students keep their own folders and marks.
begin;
select pg_temp.act_as(:teacher) \g /dev/null
set local role authenticated;
do $$ begin
  update public.game_instances set pinned = true, label = 'quiz', done_at = now()
    where id = '9a000000-0000-0000-0000-000000000001';
  perform pg_temp.expect_error($q$ update public.game_instances set label = 'party'
    where id = '9a000000-0000-0000-0000-000000000001' $q$, 'check constraint');
end $$;
select pg_temp.act_as(:ana) \g /dev/null
do $$
declare
  folder uuid;
begin
  assert (select pinned and label = 'quiz' and done_at is not null from public.game_instances
    where id = '9a000000-0000-0000-0000-000000000001'), 'students see the teacher''s pin, label and done';
  update public.game_instances set pinned = false where id = '9a000000-0000-0000-0000-000000000001';
  assert (select pinned from public.game_instances where id = '9a000000-0000-0000-0000-000000000001'),
    'a student can''t change the teacher''s pin';
  insert into public.student_folders (class_id, name) values ('c0000000-0000-0000-0000-000000000001', 'Hard ones')
    returning id into folder;
  insert into public.student_game_marks (game_id, class_id, pinned, folder_id)
    values ('9a000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', true, folder);
  -- The app's upsert (PostgREST sets every column it sends).
  insert into public.student_game_marks (game_id, class_id, archived_at)
    values ('9a000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', now())
    on conflict (student_id, game_id) do update
    set game_id = excluded.game_id, class_id = excluded.class_id, archived_at = excluded.archived_at;
  assert (select pinned and archived_at is not null and folder_id = folder from public.student_game_marks
    where game_id = '9a000000-0000-0000-0000-000000000002'), 'a student pins, files and archives a game';
  perform pg_temp.expect_error($q$ insert into public.student_folders (class_id, name)
    values ('c0000000-0000-0000-0000-000000000001', ' hard ONES ') $q$, 'duplicate key');
  -- Only in their own classes, and only for that class's games.
  perform pg_temp.expect_error($q$ insert into public.student_folders (class_id, name)
    values ('c0000000-0000-0000-0000-0000000000ff', 'Elsewhere') $q$, 'foreign key');
  perform pg_temp.expect_error($q$ insert into public.student_game_marks (game_id, class_id)
    values ('9a000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-0000000000ff') $q$, 'foreign key');
  perform pg_temp.expect_error($q$ insert into public.student_game_marks (student_id, game_id, class_id)
    values ('33333333-3333-3333-3333-333333333333', '9a000000-0000-0000-0000-000000000001',
      'c0000000-0000-0000-0000-000000000001') $q$, 'row-level security');
  delete from public.student_folders where id = folder;
  assert (select folder_id is null and pinned from public.student_game_marks
    where game_id = '9a000000-0000-0000-0000-000000000002'), 'deleting a folder keeps the marks';
  insert into public.student_folders (class_id, name) values ('c0000000-0000-0000-0000-000000000001', 'Again');
end $$;
select pg_temp.act_as(:ben) \g /dev/null
do $$ begin
  assert not exists (select 1 from public.student_folders), 'students can''t see each other''s folders';
  assert not exists (select 1 from public.student_game_marks), 'or marks';
end $$;
select pg_temp.act_as(:teacher) \g /dev/null
do $$ begin
  assert not exists (select 1 from public.student_game_marks), 'teachers don''t see students'' marks either';
end $$;
reset role;
-- Leaving the class takes them away.
delete from public.class_members where class_id = :klass and student_id = :ana;
do $$ begin
  assert not exists (select 1 from public.student_folders), 'leaving a class removes its folders';
  assert not exists (select 1 from public.student_game_marks), 'and marks';
end $$;
rollback;

\echo All database checks passed.
