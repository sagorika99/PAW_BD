-- 005: lost and found pets as two new post kinds.
-- Run once in Supabase SQL Editor (already included in schema.sql for new projects).

alter table public.posts drop constraint if exists posts_kind_check;
alter table public.posts add constraint posts_kind_check
  check (kind in ('give_away', 'adopt_request', 'rescue_alert', 'lost', 'found'));
