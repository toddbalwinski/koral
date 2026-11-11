-- The question bank can hold typed-number questions too (content/question-bank: `kind: 'number'`
-- topics): a computed `answer` and no choices. A row is now either multiple choice (2-4 choices
-- and an answer_index) or a number (answer, empty choices, no answer_index).

alter table public.question_bank
  add column answer text check (char_length(answer) between 1 and 20),
  alter column answer_index drop not null,
  drop constraint question_bank_choices_check,
  drop constraint question_bank_answer_index_check,
  drop constraint question_bank_check,
  add constraint question_bank_shape check (
    (
      answer is null
      and jsonb_typeof(choices) = 'array'
      and jsonb_array_length(choices) between 2 and 4
      and answer_index >= 0
      and answer_index < jsonb_array_length(choices)
    )
    or (answer is not null and choices = '[]'::jsonb and answer_index is null)
  );
