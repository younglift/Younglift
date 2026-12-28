-- 0009: mark the seeded demo makers (site audit 2026-12-23: demo content must not look real).
-- is_demo = true: the site labels the shop "Example shop", shows no rating, reviews or follower count,
-- and keeps the pages out of search (noindex, not in the sitemap). Only an admin or trusted code can set it.
alter table public.makers add column if not exists is_demo boolean not null default false;

update public.makers set is_demo = true, followers_base = 0
where id in ('inez', 'mara', 'ula', 'ona');

create or replace function public.guard_maker_demo()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if tg_op = 'INSERT' then new.is_demo := false; else new.is_demo := old.is_demo; end if;
  end if;
  return new;
end $$;

drop trigger if exists makers_guard_demo on public.makers;
create trigger makers_guard_demo before insert or update on public.makers
  for each row execute function public.guard_maker_demo();

-- Audit: the Knit & crochet category was empty while Ula's crochet pieces sat under Bags and Clothing.
update public.products set category = 'crochet' where id in ('bag', 'hood', 'cardigan') and maker_id = 'ula';
