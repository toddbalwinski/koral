#!/usr/bin/env bash
# Two purchases at the same moment must not overspend (game-design §12). Run by test-db.sh after
# behaviors.sql. A student with 60 coins buys a 50-coin and a 40-coin item in two overlapping
# sessions; the second must wait for the first and then be refused.
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL}"
psql_run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -At "$@"; }

dee=66666666-6666-6666-6666-666666666666
psql_run <<SQL
insert into auth.users (id, email, raw_user_meta_data) values ('$dee', 'd@test', '{"full_name":"Dee"}');
update public.profiles set role = 'student' where id = '$dee';
insert into public.coin_ledger (student_id, amount, reason, star_level) values ('$dee', 60, 'star_milestone', 1);
SQL

buy() { # item, then how long to hold the transaction open
  psql "$DATABASE_URL" -q -At 2>&1 <<SQL || true
begin;
select set_config('request.uid', '$dee', true);
set local role authenticated;
select public.buy_cosmetic('$1');
select pg_sleep($2);
commit;
SQL
}

out_a=$(mktemp)
out_b=$(mktemp)
buy sail-striped 1.5 > "$out_a" &
first=$!
sleep 0.3
buy burst-pink 0 > "$out_b" &
second=$!
wait $first $second

balance=$(psql_run -c "select coalesce(sum(amount), 0) from public.coin_ledger where student_id = '$dee'")
owned=$(psql_run -c "select count(*) from public.student_cosmetics where student_id = '$dee'")
if [ "$balance" -lt 0 ] || [ "$owned" != 1 ] || ! grep -qi "not enough coins" "$out_b"; then
  echo "concurrency check failed: balance $balance, items owned $owned"
  echo "first session:"; cat "$out_a"
  echo "second session:"; cat "$out_b"
  exit 1
fi
echo "Concurrent purchases: one went through, the other was refused (balance $balance)."

# Two new accounts use one teacher invite code at the same moment: one becomes a teacher, the other
# gets nothing (the invite row is locked and used up).
tina=11111111-1111-1111-1111-111111111111
hal=66666666-6666-6666-6666-666666666601
ivy=66666666-6666-6666-6666-666666666602
psql_run <<SQL
insert into auth.users (id, email, raw_user_meta_data) values
  ('$hal', 'hal@test', '{"full_name":"Hal"}'), ('$ivy', 'ivy@test', '{"full_name":"Ivy"}');
insert into public.teacher_invites (code, created_by) values ('RACE2345', '$tina');
SQL

take() { # user, then how long to hold the transaction open
  psql "$DATABASE_URL" -q -At 2>&1 <<SQL || true
begin;
select set_config('request.uid', '$1', true);
set local role authenticated;
select coalesce((public.set_my_role('teacher', 'RACE2345')).role::text, 'none');
select pg_sleep($2);
commit;
SQL
}
take "$hal" 1.5 > "$out_a" &
first=$!
sleep 0.3
take "$ivy" 0 > "$out_b" &
second=$!
wait $first $second

teachers=$(psql_run -c "select count(*) from public.profiles where id in ('$hal', '$ivy') and role = 'teacher'")
if [ "$teachers" != 1 ] || ! grep -qx "none" "$out_b"; then
  echo "concurrency check failed: $teachers teachers from one invite"
  echo "first session:"; cat "$out_a"
  echo "second session:"; cat "$out_b"
  exit 1
fi
echo "Concurrent invite use: one became a teacher, the other got nothing."
