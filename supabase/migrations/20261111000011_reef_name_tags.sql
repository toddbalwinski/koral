-- The teacher can hide classmates' names over their fish in the reef world (on by default).
-- Teachers change it like the class's other settings (the classes update policy).
alter table public.classes add column reef_name_tags boolean not null default true;
