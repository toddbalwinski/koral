-- Mixed numbers in typed number answers: "4 1/2" is four and a half.
--
-- answer_number() used to drop every space before parsing, so "4 1/2" read as 41/2 (20 1/2): a
-- student who typed the right mixed number was marked wrong, and a teacher's "4 1/2" answer key
-- was stored as 41/2. Same rules as parseNumber() in src/lib/grading.ts:
--   - thousands commas are ignored ("1,000");
--   - spaces around a fraction's slash are ignored ("3 / 4");
--   - a whole number, one space, then a fraction is a mixed number ("4 1/2", "-2 3/4");
--   - otherwise a fraction has no other spaces ("4 1/2 3" is not a number);
--   - spaces inside a whole number or decimal are thousands separators ("1 000").
-- Answers are compared by value (typed[1] * key[2] = key[1] * typed[2]), so callers don't change.

create or replace function public.answer_number(t text)
returns numeric[]
language sql
immutable
set search_path = ''
as $$
  select case
    when mixed is not null then
      case when mixed[4]::numeric = 0 then null
        else array[
          (case when mixed[1] = '-' then -1 else 1 end)
            * (mixed[2]::numeric * mixed[4]::numeric + mixed[3]::numeric),
          mixed[4]::numeric
        ] end
    when s like '%/%' then
      case
        when s !~ '^-?\d+/\d+$' then null
        when split_part(s, '/', 2)::numeric = 0 then null
        else array[split_part(s, '/', 1)::numeric, split_part(s, '/', 2)::numeric]
      end
    when replace(s, ' ', '') ~ '^-?(\d+\.?\d*|\.\d+)$' then array[replace(s, ' ', '')::numeric, 1::numeric]
  end
  from (
    select s, regexp_match(s, '^(-?)(\d+) (\d+)/(\d+)$') as mixed
    from (
      select regexp_replace(
        regexp_replace(
          regexp_replace(replace(coalesce(t, ''), ',', ''), '^\s+|\s+$', '', 'g'),
          '\s*/\s*', '/', 'g'),
        '\s+', ' ', 'g') as s
    ) as cleaned
  ) as typed;
$$;
revoke execute on function public.answer_number(text) from public, anon;
