-- 004: success stories. A post can end as 'found_home' (adopted / rescued) instead of just 'closed'.
-- Run once in Supabase SQL Editor (already included in schema.sql for new projects).

alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts add constraint posts_status_check
  check (status in ('open', 'someone_helping', 'closed', 'found_home'));

-- Only active posts can start a new chat (finished ones keep their existing chats).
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
