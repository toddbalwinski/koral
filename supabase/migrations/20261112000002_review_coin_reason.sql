-- Coins for correct answers in a daily review (finish_review, next migration). Alone in its own
-- file: a new enum value can't be used in the transaction that adds it.
alter type public.coin_reason add value 'review';
