-- Разбор готового ролика против промта (заказчица 07.12.2026: «Начни делать
-- доделки завода»). Пишет video-from-bot; читает приёмник (watch-videos.mjs)
-- и кладёт critical_issue / revision_instruction в задание бригаде.
-- Нет значения — старый ролик или сбой: приёмник работает как раньше.
alter table public.incoming_videos add column if not exists render_review jsonb;
