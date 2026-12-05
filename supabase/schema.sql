-- GullyScore cloud backup. Run once in Supabase -> SQL Editor.
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

drop policy if exists "own row select" on public.user_data;
drop policy if exists "own row insert" on public.user_data;
drop policy if exists "own row update" on public.user_data;
drop policy if exists "own row delete" on public.user_data;
create policy "own row select" on public.user_data for select to authenticated using (auth.uid() = user_id);
create policy "own row insert" on public.user_data for insert to authenticated with check (auth.uid() = user_id);
create policy "own row update" on public.user_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row delete" on public.user_data for delete to authenticated using (auth.uid() = user_id);

-- every write gets a fresh version stamp (the app uses it to detect another device's changes)
create or replace function public.touch_user_data() returns trigger language plpgsql as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end $$;
drop trigger if exists touch_user_data on public.user_data;
create trigger touch_user_data before insert or update on public.user_data
  for each row execute function public.touch_user_data();
