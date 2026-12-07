-- Каждая отправленная в бот версия промта (07.12.2026).
-- Разбор готового ролика брал video_ideas.prompt — одну версию на идею, часто
-- устаревшую: дубль бобра снят по v6, а разбор сравнил его с v4 и выдал ложное
-- «смысл не прошёл». Теперь разбор получает последние версии и сам находит ту,
-- по которой снят дубль.
create table if not exists public.sent_prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  idea_id uuid references public.video_ideas (id) on delete set null,
  slug text,
  version text not null,
  prompt text not null,
  prompt_hash text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, prompt_hash)
);
alter table public.sent_prompts enable row level security;
drop policy if exists "sent_prompts_owner_all" on public.sent_prompts;
create policy "sent_prompts_owner_all" on public.sent_prompts
  for all using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create index if not exists idx_sent_prompts_slug on public.sent_prompts (user_id, slug, sent_at desc);
create index if not exists idx_sent_prompts_idea on public.sent_prompts (idea_id, sent_at desc);
