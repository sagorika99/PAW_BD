-- 002: several photos per post, saved posts, admin moderation, sample-post flag.
-- Run once in Supabase SQL Editor (already included in schema.sql for new projects).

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
