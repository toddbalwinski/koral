-- Study mode (backlog #23): flashcards of a game's questions with their right answers, for
-- students to review. Only questions the student has already answered in that game, and only
-- when the teacher shows answers, so a card never shows an answer the student couldn't
-- already have seen after playing.

create function public.study_cards(game_id uuid)
returns table (question_id text, prompt text, answer text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    q.elem ->> 'id',
    q.elem ->> 'prompt',
    case coalesce(q.elem ->> 'type', 'choice')
      when 'text' then q.elem -> 'answers' ->> 0
      when 'number' then q.elem ->> 'answer'
      when 'multi' then (
        select string_agg(q.elem -> 'choices' ->> (i.idx)::integer, ', ' order by (i.idx)::integer)
        from jsonb_array_elements_text(q.elem -> 'answerIndexes') as i (idx)
      )
      when 'order' then (
        select string_agg(t.item, ' → ' order by t.ord)
        from jsonb_array_elements_text(q.elem -> 'items') with ordinality as t (item, ord)
      )
      when 'match' then (
        select string_agg((t.pair ->> 'left') || ' → ' || (t.pair ->> 'right'), '; ' order by t.ord)
        from jsonb_array_elements(q.elem -> 'pairs') with ordinality as t (pair, ord)
      )
      else q.elem -> 'choices' ->> (q.elem ->> 'answerIndex')::integer
    end
  from public.game_instances gi
  join public.game_content gc on gc.id = gi.content_id
  cross join lateral jsonb_array_elements(gc.question_set -> 'questions') with ordinality as q (elem, ord)
  where gi.id = game_id
    and gi.reveal_answers
    and public.in_class(gi.class_id)
    and exists (
      select 1
      from public.play_answers pa
      join public.play_sessions ps on ps.id = pa.session_id
      where ps.student_id = (select auth.uid())
        and ps.game_instance_id = gi.id
        and pa.question_id = q.elem ->> 'id'
    )
  order by q.ord;
$$;

revoke execute on function public.study_cards(uuid) from public, anon;
grant execute on function public.study_cards(uuid) to authenticated;
