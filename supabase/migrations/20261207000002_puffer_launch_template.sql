-- Puffer Launch: pull the puffer fish back in the sling and launch it at the answer.
-- A new enum value needs its own migration. "if not exists": the hosted project already has this value from
-- an earlier run of this branch (its history record was removed on 2026-12-06; Postgres can't drop an enum
-- value), so there it only records the migration. There the value sorts before 'reef-defense'; nothing
-- depends on the enum's order.
alter type public.game_template add value if not exists 'puffer-launch';
