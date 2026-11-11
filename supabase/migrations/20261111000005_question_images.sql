-- Pictures in questions (backlog #2). A question may carry an optional "image": a path in the
-- question-images Storage bucket, "<teacher id>/<random uuid>.<png|jpg|jpeg|gif|webp>", and an
-- "imageAlt" describing it for screen readers. Both go to students with the question.
--
-- The bucket is public-read (pictures load by URL in games, and the random file names can't be
-- guessed or listed) and only teachers can upload, only into their own folder, up to 2 MB, images
-- only. The bucket and its policies are created only where Supabase Storage exists, so plain
-- Postgres (CI, local tests) still applies this file.
--
-- Questions with a picture play in the Quiz game (the canvas games don't draw pictures);
-- playsInArcade() in src/lib/questionSet.ts decides.

do $storage$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('question-images', 'question-images', true, 2097152,
      array['image/png', 'image/jpeg', 'image/gif', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy "Teachers upload question images to their folder" on storage.objects
        for insert to authenticated
        with check (
          bucket_id = 'question-images'
          and public.is_teacher()
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
    $p$;
    execute $p$
      create policy "Teachers delete their question images" on storage.objects
        for delete to authenticated
        using (
          bucket_id = 'question-images'
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
    $p$;
  end if;
end
$storage$;

-- get_game_for_play: as in 20261111000001_order_match.sql, plus each question's image path.
create or replace function public.get_game_for_play(game_id uuid)
returns table (
  title text,
  template public.game_template,
  reveal_answers boolean,
  shuffle_questions boolean,
  shuffle_choices boolean,
  speed_bonus boolean,
  time_limit_seconds integer,
  lives smallint,
  endless boolean,
  question_set jsonb
)
language sql
-- volatile: put-in-order and matching items are shuffled on every load
volatile
security definer
set search_path = ''
as $$
  select
    gi.title,
    gi.template,
    gi.reveal_answers,
    gi.shuffle_questions,
    gi.shuffle_choices,
    gi.speed_bonus,
    gi.time_limit_seconds,
    gi.lives,
    gi.endless,
    (gc.question_set - 'questions') || jsonb_build_object(
      'questions',
      (
        select coalesce(
          jsonb_agg(
            jsonb_strip_nulls(jsonb_build_object(
              'id', q.elem -> 'id',
              'type', q.elem -> 'type',
              'prompt', q.elem -> 'prompt',
              'image', q.elem -> 'image',
              'imageAlt', q.elem -> 'imageAlt',
              'lefts', case when q.elem ->> 'type' = 'match' then (
                select jsonb_agg(p.pair -> 'left' order by p.ord)
                from jsonb_array_elements(q.elem -> 'pairs') with ordinality as p (pair, ord)
              ) end,
              'choices', case q.elem ->> 'type'
                when 'order' then (
                  select jsonb_agg(i.item order by random())
                  from jsonb_array_elements(q.elem -> 'items') as i (item)
                )
                when 'match' then (
                  select jsonb_agg(p.pair -> 'right' order by random())
                  from jsonb_array_elements(q.elem -> 'pairs') as p (pair)
                )
                else coalesce(q.elem -> 'choices', '[]'::jsonb)
              end
            ))
            order by q.ord
          ),
          '[]'::jsonb
        )
        from jsonb_array_elements(gc.question_set -> 'questions') with ordinality as q (elem, ord)
      )
    )
  from public.game_instances gi
  join public.game_content gc on gc.id = gi.content_id
  where gi.id = game_id and public.in_class(gi.class_id);
$$;
