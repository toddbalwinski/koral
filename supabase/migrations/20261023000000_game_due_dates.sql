-- Optional due date for a game. Null means no due date.
-- A student is on time if they have a finished play (completed_at) at or before due_at.
-- Existing policies already let teachers set it ("Teachers update class games") and
-- students read it ("Students read their class games").

alter table public.game_instances add column due_at timestamptz;
