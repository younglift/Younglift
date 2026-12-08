-- 0002 (2026-12-08) · Phase 1: each signed-in buyer's own data lives in Supabase.
-- Applied on top of 0001_init.sql (applied 2026-11-12, seed with the old 3 makers / 14 pieces).
-- The catalog the app shows is still the mock in lib/data, whose ids differ from the old seed, so the
-- buyer tables lose their foreign keys to makers/products until phase 2 rebuilds the catalog. No rows are deleted.
-- Safe to run more than once.

-- profiles: taste stays in profiles.taste; everything else a buyer sets (onboarding flags, address,
-- notifications, watched stories, hidden makers) in prefs.
alter table public.profiles add column if not exists prefs jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_prefs_object;
alter table public.profiles add constraint profiles_prefs_object check (jsonb_typeof(prefs) = 'object' and pg_column_size(prefs) < 20000);
alter table public.profiles drop constraint if exists profiles_taste_object;
alter table public.profiles add constraint profiles_taste_object check (jsonb_typeof(taste) = 'object' and pg_column_size(taste) < 5000);

-- update needs WITH CHECK too; insert only as yourself and only as a buyer (sign-up trigger normally does it)
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'buyer');

-- catalog links off until phase 2
alter table public.follows     drop constraint if exists follows_maker_id_fkey;
alter table public.saves       drop constraint if exists saves_product_id_fkey;
alter table public.board_items drop constraint if exists board_items_product_id_fkey;
alter table public.bag_items   drop constraint if exists bag_items_product_id_fkey;

-- sane sizes
alter table public.follows     drop constraint if exists follows_maker_id_len;
alter table public.follows     add  constraint follows_maker_id_len check (char_length(maker_id) between 1 and 80);
alter table public.saves       drop constraint if exists saves_product_id_len;
alter table public.saves       add  constraint saves_product_id_len check (char_length(product_id) between 1 and 80);
alter table public.board_items drop constraint if exists board_items_product_id_len;
alter table public.board_items add  constraint board_items_product_id_len check (char_length(product_id) between 1 and 80);
alter table public.bag_items   drop constraint if exists bag_items_product_id_len;
alter table public.bag_items   add  constraint bag_items_product_id_len check (char_length(product_id) between 1 and 80);
alter table public.bag_items   drop constraint if exists bag_items_qty_max;
alter table public.bag_items   add  constraint bag_items_qty_max check (qty between 1 and 10);
alter table public.bag_items   drop constraint if exists bag_items_variant_object;
alter table public.bag_items   add  constraint bag_items_variant_object check (jsonb_typeof(variant) = 'object' and pg_column_size(variant) < 1000);
alter table public.boards      drop constraint if exists boards_name_len;
alter table public.boards      add  constraint boards_name_len check (char_length(name) between 1 and 60);

-- signed-out visitors get no access to buyer data at all (RLS already returns nothing; this is belt and braces)
revoke all on public.profiles, public.follows, public.saves, public.boards, public.board_items, public.bag_items from anon;
