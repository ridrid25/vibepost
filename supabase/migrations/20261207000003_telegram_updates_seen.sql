-- Повтор одного и того же обновления Telegram больше не выполняется дважды
-- (07.12.2026: шесть партий идей подряд, раз в минуту, без нажатий заказчицы).
-- Telegram присылает обновление заново, если вебхук не ответил вовремя; «Идеи»
-- ждут генератор больше минуты — и каждый повтор запускал новую партию.
create table if not exists public.telegram_updates_seen (
  update_id bigint primary key,
  seen_at timestamptz not null default now()
);
alter table public.telegram_updates_seen enable row level security;
-- Политик нет: пишет только вебхук через service_role.
