-- PawBD schema. Run this whole file in Supabase: SQL Editor -> New query -> Run.

-- 1. Profiles (one row per user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  city text,
  created_at timestamptz not null default now()
);

-- Auto-create a profile when a user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Posts: give-away, adoption request, rescue alert
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('give_away', 'adopt_request', 'rescue_alert', 'lost', 'found')),
  species text not null check (species in ('cat', 'dog')),
  title text not null check (char_length(title) between 3 and 120),
  description text check (char_length(description) <= 2000),
  age_text text,
  photo_url text,
  latitude double precision,
  longitude double precision,
  division text,
  district text,
  contact text,
  status text not null default 'open' check (status in ('open', 'someone_helping', 'closed', 'found_home')),
  created_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  gender text check (gender in ('male', 'female')),
  size text check (size in ('small', 'medium', 'large')),
  vaccinated boolean,
  neutered boolean
);

create index if not exists posts_kind_status_idx on public.posts (kind, status, created_at desc);
create index if not exists posts_district_idx on public.posts (district);

-- Rescue alerts auto-expire after 14 days unless renewed
create or replace function public.set_default_expiry()
returns trigger language plpgsql as $$
begin
  if new.kind = 'rescue_alert' and new.expires_at is null then
    new.expires_at := now() + interval '14 days';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_default_expiry on public.posts;
create trigger posts_default_expiry
  before insert on public.posts
  for each row execute function public.set_default_expiry();

-- 3. Reports (flag spam / fake posts)
create table if not exists public.post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  reason text not null,
  reported_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  unique (post_id, reported_by)
);

-- 4. Row Level Security
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_reports enable row level security;

-- profiles: a user can read and edit only their own profile
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- posts: everyone can read non-expired posts; only owners can change them
create policy "posts_read_all" on public.posts
  for select using (expires_at is null or expires_at > now());
-- owners also see their own expired posts (so they can renew them from "My posts")
create policy "posts_read_own" on public.posts
  for select to authenticated using (auth.uid() = created_by);
create policy "posts_insert_own" on public.posts
  for insert to authenticated with check (auth.uid() = created_by);
create policy "posts_update_own" on public.posts
  for update to authenticated using (auth.uid() = created_by);
create policy "posts_delete_own" on public.posts
  for delete to authenticated using (auth.uid() = created_by);

-- Let any signed-in user mark a rescue alert as "someone is helping"
create or replace function public.mark_helping(p_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.posts
  set status = 'someone_helping'
  where id = p_id and kind = 'rescue_alert' and status = 'open';
$$;
grant execute on function public.mark_helping(uuid) to authenticated;

-- reports: signed-in users can file; nobody reads them from the client
create policy "reports_insert" on public.post_reports
  for insert to authenticated with check (auth.uid() = reported_by);

-- 5. Contact privacy: hide the `contact` column from anonymous visitors
-- (Column-level revoke does nothing when table-level SELECT exists, so revoke the
-- table grant and re-grant every column except `contact`.)
revoke select on public.posts from anon;
grant select (id, kind, species, title, description, age_text, photo_url, latitude,
              longitude, division, district, status, created_by, created_at, expires_at,
              gender, size, vaccinated, neutered)
  on public.posts to anon;

-- 6. Storage bucket for photos
insert into storage.buckets (id, name, public)
values ('animal-photos', 'animal-photos', true)
on conflict (id) do nothing;

create policy "photos_public_read" on storage.objects
  for select using (bucket_id = 'animal-photos');
create policy "photos_upload_signed_in" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'animal-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'animal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 7. Several photos, saved posts, admin moderation (same as migrations/002)
-- Several photos per post. photo_url stays as the cover (= photo_urls[1]).
alter table public.posts add column if not exists photo_urls text[] not null default '{}';
update public.posts set photo_urls = array[photo_url] where photo_url is not null and photo_urls = '{}';
grant select (photo_urls) on public.posts to anon;

-- Hidden flag for seeded demo posts (not granted to anon, never shown).
-- Remove them all with: delete from public.posts where is_sample;
alter table public.posts add column if not exists is_sample boolean not null default false;

-- Saved posts: each user sees and changes only their own rows.
create table if not exists public.saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
alter table public.saved_posts enable row level security;
create policy "saved_select_own" on public.saved_posts
  for select to authenticated using (auth.uid() = user_id);
create policy "saved_insert_own" on public.saved_posts
  for insert to authenticated with check (auth.uid() = user_id);
create policy "saved_delete_own" on public.saved_posts
  for delete to authenticated using (auth.uid() = user_id);

-- Admins. No policies on the table: clients can't read or change it; only is_admin() reads it.
-- Make someone admin (SQL Editor only):
--   insert into public.admins (user_id) select id from auth.users where email = 'admin@example.com';
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

-- Admins can read and dismiss reports, and read, hide or delete any post.
create policy "reports_admin_select" on public.post_reports
  for select to authenticated using (public.is_admin());
create policy "reports_admin_delete" on public.post_reports
  for delete to authenticated using (public.is_admin());
create policy "posts_admin_select" on public.posts
  for select to authenticated using (public.is_admin());
create policy "posts_admin_update" on public.posts
  for update to authenticated using (public.is_admin());
create policy "posts_admin_delete" on public.posts
  for delete to authenticated using (public.is_admin());

-- 8. Private messages (same as migrations/003)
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
  where id = p_post and status in ('open', 'someone_helping') and (expires_at is null or expires_at > now());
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
