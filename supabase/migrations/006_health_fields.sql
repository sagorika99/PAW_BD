-- 006: health and description fields. NULL means "not sure / not given".
-- Run once in Supabase SQL Editor (already included in schema.sql for new projects).

alter table public.posts add column if not exists gender text check (gender in ('male', 'female'));
alter table public.posts add column if not exists size text check (size in ('small', 'medium', 'large'));
alter table public.posts add column if not exists vaccinated boolean;
alter table public.posts add column if not exists neutered boolean;

-- Anonymous visitors read posts through a column list, so new columns must be granted.
grant select (gender, size, vaccinated, neutered) on public.posts to anon;
