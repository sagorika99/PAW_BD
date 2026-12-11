-- 003: private messages between a post's owner and people interested in it,
-- so nobody has to share a phone number. Run once in Supabase SQL Editor
-- (already included in schema.sql for new projects).

-- One conversation per (post, interested person).
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  asker_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (post_id, asker_id),
  check (owner_id <> asker_id)
);
create index if not exists conversations_owner_idx on public.conversations (owner_id, last_message_at desc);
create index if not exists conversations_asker_idx on public.conversations (asker_id, last_message_at desc);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Only the two people in a conversation can see it. No insert/update/delete
-- policies: conversations are created only through start_conversation().
create policy "conversations_select_participant" on public.conversations
  for select to authenticated using (auth.uid() in (owner_id, asker_id));

create policy "messages_select_participant" on public.messages
  for select to authenticated using (
    exists (select 1 from public.conversations c
            where c.id = conversation_id and auth.uid() in (c.owner_id, c.asker_id)));
create policy "messages_insert_participant" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid() and read_at is null and
    exists (select 1 from public.conversations c
            where c.id = conversation_id and auth.uid() in (c.owner_id, c.asker_id)));

-- Open (or reuse) the caller's conversation about a visible, not-closed post.
-- The owner is read from the post, so a client can't pick who it talks to.
create or replace function public.start_conversation(p_post uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select created_by into v_owner from posts
  where id = p_post and status <> 'closed' and (expires_at is null or expires_at > now());
  if v_owner is null then raise exception 'This post is closed or no longer available'; end if;
  if v_owner = auth.uid() then raise exception 'You cannot message your own post'; end if;

  insert into conversations (post_id, owner_id, asker_id)
  values (p_post, v_owner, auth.uid())
  on conflict (post_id, asker_id) do nothing;
  select id into v_id from conversations where post_id = p_post and asker_id = auth.uid();
  return v_id;
end;
$$;
revoke execute on function public.start_conversation(uuid) from public, anon;
grant execute on function public.start_conversation(uuid) to authenticated;

-- Mark the other person's messages in a conversation as read.
create or replace function public.mark_read(p_conversation uuid)
returns void language sql security definer set search_path = public as $$
  update messages m set read_at = now()
  from conversations c
  where m.conversation_id = p_conversation and c.id = p_conversation
    and auth.uid() in (c.owner_id, c.asker_id)
    and m.sender_id <> auth.uid() and m.read_at is null;
$$;
revoke execute on function public.mark_read(uuid) from public, anon;
grant execute on function public.mark_read(uuid) to authenticated;

-- Keep the inbox sorted by latest activity.
create or replace function public.touch_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;
drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- Live updates in the chat page (Realtime applies the RLS policies above).
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end;
$$;
