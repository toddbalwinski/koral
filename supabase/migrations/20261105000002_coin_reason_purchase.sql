-- Coins spent in the cosmetics shop (game-design §12). A new enum value needs its own migration.
alter type public.coin_reason add value 'purchase';
