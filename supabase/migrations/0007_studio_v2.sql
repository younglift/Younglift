-- 0007 (2026-12-08) · Studio v2 (approved by both founders 2026-12-08, docs/design/screens/png/studio-v2/).
-- The shop exists from the moment someone applies: "Send to Uplift" creates the maker (hidden, status 'applied'),
-- its first pieces and the application in one go. Admin approves the shop; Go live needs only payouts (+ the shop basics).
begin;

-- statuses: applied (waiting for review) → approved (can finish, still hidden) → live; or rejected
alter table public.makers drop constraint if exists makers_status_check;
alter table public.makers add constraint makers_status_check check (status in ('applied', 'approved', 'live', 'rejected'));
alter table public.makers alter column status set default 'applied';
alter table public.makers add column if not exists link text check (link is null or char_length(link) <= 300);

-- v2 categories add Leather and Wood
alter table public.makers drop constraint if exists makers_categories_check;
alter table public.makers add constraint makers_categories_check check (categories <@ array['jewelry','ceramics','crochet','clothing','accessories','home','prints','leather','wood','other'] and cardinality(categories) <= 10);
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check check (category in ('jewelry','ceramics','crochet','clothing','accessories','home','prints','leather','wood','other'));
alter table public.maker_applications drop constraint if exists maker_applications_categories_check;
alter table public.maker_applications add constraint maker_applications_categories_check check (categories <@ array['jewelry','ceramics','crochet','clothing','accessories','home','prints','leather','wood','other']);

-- one shop per person
create unique index if not exists makers_one_per_owner on public.makers (owner_id) where owner_id is not null;

-- "Send to Uplift": the shop, its first pieces and the application, all or nothing.
-- shop:   {name, shopName, city, categories[], portraitUrl, about, link?}
-- pieces: [{title, priceCents, imageUrl}]  (3 to 10)
create or replace function public.submit_shop(shop jsonb, pieces jsonb, makes_itself boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid(); mail text; base text; s text; i int := 2; app uuid; p jsonb; k int := 0;
  nm text := left(trim(coalesce(shop->>'name', '')), 40);
  cats text[] := coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(shop->'categories', '[]'::jsonb)) x), '{}');
begin
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not makes_itself then raise exception 'only things you make yourself' using errcode = '22023'; end if;
  if exists (select 1 from public.makers where owner_id = me) then raise exception 'you already have a shop' using errcode = '23505'; end if;
  if nm = '' or trim(coalesce(shop->>'shopName', '')) = '' or trim(coalesce(shop->>'city', '')) = '' or cardinality(cats) = 0
     or trim(coalesce(shop->>'portraitUrl', '')) = '' or trim(coalesce(shop->>'about', '')) = '' then
    raise exception 'shop details missing' using errcode = '22023';
  end if;
  if jsonb_typeof(pieces) <> 'array' or jsonb_array_length(pieces) < 3 or jsonb_array_length(pieces) > 10 then
    raise exception 'add 3 to 10 pieces' using errcode = '22023';
  end if;
  select email into mail from auth.users where id = me;

  base := regexp_replace(lower(translate(nm, 'ąčęėįšųūžĄČĘĖĮŠŲŪŽäöüßÄÖÜąćęłńóśźżĄĆĘŁŃÓŚŹŻāēīōūĀĒĪŌŪõÕ', 'aceeisuuzACEEISUUZaousAOUacelnoszzACELNOSZZaeiouAEIOUoO')), '[^a-z0-9]', '', 'g');
  if base = '' then base := 'maker'; end if;
  base := left(base, 30); s := base;
  while exists (select 1 from public.makers where id = s) loop s := base || i; i := i + 1; end loop;

  insert into public.makers (id, slug, owner_id, name, studio, city, categories, bio, portrait_url, cover_url, link, status, last_active_at, slide_order)
  values (s, s, me, nm, left(trim(shop->>'shopName'), 60), left(trim(shop->>'city'), 60), cats, left(trim(shop->>'about'), 600),
          left(shop->>'portraitUrl', 500), left(shop->>'portraitUrl', 500), nullif(left(trim(coalesce(shop->>'link', '')), 300), ''), 'applied', now(), '{work,meet,process,piece}');

  for p in select * from jsonb_array_elements(pieces) loop
    k := k + 1;
    if trim(coalesce(p->>'title', '')) = '' or coalesce(p->>'imageUrl', '') = '' or (p->>'priceCents')::int is null or (p->>'priceCents')::int <= 0 then
      raise exception 'piece % is missing a photo, name or price', k using errcode = '22023';
    end if;
    insert into public.products (maker_id, title, price_cents, images, category, status, stock, made_count, created_at)
    values (s, left(trim(p->>'title'), 80), (p->>'priceCents')::int, array[left(p->>'imageUrl', 500)], cats[1], 'live', 1, 1, now() + make_interval(secs => -k));
  end loop;

  insert into public.maker_applications (user_id, name, email, city, country, link, categories, photos, about, makes_itself, maker_id)
  values (me, nm, coalesce(mail, ''), left(trim(shop->>'city'), 60), '', nullif(left(trim(coalesce(shop->>'link', '')), 300), ''), cats,
          (select coalesce(array_agg(left(x->>'imageUrl', 500)), '{}') from jsonb_array_elements(pieces) x), left(trim(shop->>'about'), 600), true, s)
  returning id into app;

  return jsonb_build_object('makerId', s, 'applicationId', app);
end $$;
revoke all on function public.submit_shop(jsonb, jsonb, boolean) from public, anon;
grant execute on function public.submit_shop(jsonb, jsonb, boolean) to authenticated;

-- Approve: the shop already exists; it becomes approved (still hidden until Go live).
create or replace function public.approve_application(app uuid)
returns text language plpgsql security definer set search_path = public as $$
declare a public.maker_applications;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.maker_applications where id = app for update;
  if a.id is null or a.status <> 'pending' or a.maker_id is null then return null; end if;
  update public.makers set status = 'approved' where id = a.maker_id and status = 'applied';
  update public.maker_applications set status = 'approved', reviewed_at = now() where id = app;
  return a.maker_id;
end $$;

create or replace function public.reject_application(app uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare a public.maker_applications;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.maker_applications where id = app and status = 'pending' for update;
  if a.id is null then return false; end if;
  update public.maker_applications set status = 'rejected', reviewed_at = now() where id = app;
  if a.maker_id is not null then update public.makers set status = 'rejected' where id = a.maker_id and status = 'applied'; end if;
  return true;
end $$;

-- Go live (v2): approved, payouts connected, photo + bio, at least 3 live pieces.
create or replace function public.go_live()
returns boolean language plpgsql security definer set search_path = public as $$
declare m public.makers;
begin
  select * into m from public.makers where owner_id = auth.uid() limit 1;
  if m.id is null or m.status <> 'approved' or not m.payouts_connected then return false; end if;
  if m.portrait_url = '' or m.bio = '' then return false; end if;
  if (select count(*) from public.products p where p.maker_id = m.id and p.status = 'live' and p.private_for is null) < 3 then return false; end if;
  update public.makers set status = 'live', live_at = now() where id = m.id;
  return true;
end $$;

-- applications are now created only by submit_shop (one place that checks everything)
drop policy if exists "applications: apply as yourself" on public.maker_applications;
revoke insert on public.maker_applications from authenticated;


commit;
