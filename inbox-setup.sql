-- Run this in Supabase SQL Editor after creating your project.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  message text not null check (char_length(trim(message)) between 1 and 5000),
  created_at timestamptz not null default now(),
  is_read boolean not null default false
);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant insert on public.contact_messages to anon;
grant select, update, delete on public.contact_messages to authenticated;

drop policy if exists "Visitors can send a message" on public.contact_messages;
create policy "Visitors can send a message"
  on public.contact_messages for insert to anon
  with check (
    char_length(trim(name)) between 1 and 100
    and char_length(email) between 3 and 254
    and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    and char_length(trim(message)) between 1 and 5000
  );

drop policy if exists "Only signed-in owner can read messages" on public.contact_messages;
create policy "Only signed-in owner can read messages"
  on public.contact_messages for select to authenticated
  using (auth.uid() is not null);

drop policy if exists "Only signed-in owner can update messages" on public.contact_messages;
create policy "Only signed-in owner can update messages"
  on public.contact_messages for update to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

drop policy if exists "Only signed-in owner can delete messages" on public.contact_messages;
create policy "Only signed-in owner can delete messages"
  on public.contact_messages for delete to authenticated
  using (auth.uid() is not null);
