-- Run once in Supabase SQL Editor on an existing project (already included in schema.sql).
-- Lets owners see their own expired posts so they can renew them from "My posts".
create policy "posts_read_own" on public.posts
  for select to authenticated using (auth.uid() = created_by);
