-- 0005 (2026-12-08) · Fix for 0003, found by supabase/tests/catalog_rls.sql: the field guards used is_trusted(), which
-- looks at the JWT. Inside go_live() (security definer) the JWT is still the maker's, so the guard reverted status → live.
-- Now the guards run as the caller (security invoker) and look at the database role doing the write:
-- 'authenticated' / 'anon' = a user through the API → guarded (unless admin); our own security-definer functions,
-- the service role (server) and the SQL editor → allowed.
begin;

create or replace function public.guard_maker_fields()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.id := old.id; new.slug := old.slug; new.owner_id := old.owner_id; new.status := old.status;
    new.live_at := old.live_at; new.followers_base := old.followers_base; new.reply_hours := old.reply_hours;
    new.stripe_account_id := old.stripe_account_id; new.payouts_connected := old.payouts_connected;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

create or replace function public.guard_product_fields()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.id := old.id; new.maker_id := old.maker_id; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.guard_review_fields()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.id := old.id; new.order_item_id := old.order_item_id; new.maker_id := old.maker_id; new.product_id := old.product_id;
    new.rating := old.rating; new.text := old.text; new.who := old.who; new.created_at := old.created_at;
  end if;
  return new;
end $$;

commit;
