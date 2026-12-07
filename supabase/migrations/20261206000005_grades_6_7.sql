-- Grades 6 and 7 (Virginia SOL middle-school content in the question bank): classes, the bank and teachers'
-- saved questions accept grades 3 to 7. Mirrored by GRADE_LEVELS in src/lib/types.ts.

alter table public.classes drop constraint classes_grade_level_check;
alter table public.classes add constraint classes_grade_level_check check (grade_level between 3 and 7);

alter table public.question_bank drop constraint question_bank_grade_level_check;
alter table public.question_bank add constraint question_bank_grade_level_check check (grade_level between 3 and 7);

alter table public.teacher_questions drop constraint teacher_questions_grade_level_check;
alter table public.teacher_questions add constraint teacher_questions_grade_level_check check (grade_level between 3 and 7);
