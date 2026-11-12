-- Coin reasons for the reef shop (20261111000008_reef_shop.sql). New enum values need their own
-- migration, committed before anything uses them.
alter type public.coin_reason add value 'reef_purchase';
alter type public.coin_reason add value 'reef_refund';
