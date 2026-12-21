-- 0003 (2026-12-08) · Phase 2: the catalog (makers, pieces, posts, reviews) and maker applications in Supabase,
-- in the shape the app uses today (lib/types.ts, design 07). Replaces the old 0001 catalog tables, which only held the
-- Nov 12 test seed (Justinas approved deleting it, 2026-12-08). Buyer data from 0002 is not touched.
-- Run once in Supabase → SQL editor, then 0004_seed_catalog.sql.

begin;

-- ---------- out with the old catalog (orders/order_items/messages lose their FKs; they are empty and get rebuilt in phases 3–4) ----------
drop table if exists public.media cascade;
drop table if exists public.posts cascade;
drop table if exists public.products cascade;
drop table if exists public.maker_applications cascade;
drop table if exists public.makers cascade;

-- ---------- makers ----------
create table public.makers (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 1 and 40),
  studio text not null default '' check (char_length(studio) <= 60),
  city text not null default '' check (char_length(city) <= 60),
  country text not null default 'LT' check (country in ('LT', 'LV', 'EE', 'PL', 'DE')),
  categories text[] not null default '{}' check (categories <@ array['jewelry','ceramics','crochet','clothing','accessories','home','prints','other'] and cardinality(categories) <= 8),
  pronouns text not null default 'they' check (pronouns in ('she', 'he', 'they')),
  tagline text not null default '' check (char_length(tagline) <= 80),
  bio text not null default '' check (char_length(bio) <= 2000),
  portrait_url text not null default '' check (char_length(portrait_url) <= 500),
  cover_url text not null default '' check (char_length(cover_url) <= 500),
  video jsonb check (video is null or (jsonb_typeof(video) = 'object' and pg_column_size(video) < 4000)),
  status text not null default 'approved' check (status in ('approved', 'live')),
  live_at timestamptz,
  followers_base int not null default 0 check (followers_base >= 0),   -- demo makers' starting count; real follows are added on top
  ships_min int not null default 2 check (ships_min between 0 and 60),
  ships_max int not null default 3 check (ships_max between 0 and 60),
  reply_hours int check (reply_hours is null or reply_hours >= 0),
  last_active_at timestamptz,
  custom_requests_open boolean not null default true,
  gift_wrap jsonb check (gift_wrap is null or (jsonb_typeof(gift_wrap) = 'object' and pg_column_size(gift_wrap) < 2000)),
  free_shipping_from_cents int check (free_shipping_from_cents is null or free_shipping_from_cents between 0 and 10000000),
  collage text[] not null default '{}' check (cardinality(collage) <= 3),
  slide_order text[] not null default '{work,meet,process,piece}' check (slide_order <@ array['work','meet','process','piece']),
  thank_you_note text not null default '' check (char_length(thank_you_note) <= 600),
  stripe_account_id text,
  payouts_connected boolean not null default false,
  created_at timestamptz not null default now()
);
create index makers_owner_idx on public.makers (owner_id);

-- ---------- pieces ----------
create table public.products (
  id text primary key default replace(gen_random_uuid()::text, '-', '') check (id ~ '^[a-zA-Z0-9_-]{1,64}$'),
  maker_id text not null references public.makers (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  subtitle text check (subtitle is null or char_length(subtitle) <= 60),
  description text not null default '' check (char_length(description) <= 3000),
  price_cents int not null check (price_cents between 0 and 10000000),
  currency text not null default 'EUR' check (currency = 'EUR'),
  images text[] not null default '{}' check (cardinality(images) <= 12),
  hero jsonb check (hero is null or jsonb_typeof(hero) = 'object'),
  category text not null default 'other' check (category in ('jewelry','ceramics','crochet','clothing','accessories','home','prints','other')),
  kind text check (kind is null or char_length(kind) <= 40),
  materials text[] not null default '{}' check (cardinality(materials) <= 12),
  sizes jsonb check (sizes is null or (jsonb_typeof(sizes) = 'object' and pg_column_size(sizes) < 2000)),
  made_to_order boolean not null default false,
  stock int not null default 1 check (stock between 0 and 9999),
  made_count int not null default 1 check (made_count between 0 and 9999),
  ships_within_days int not null default 3 check (ships_within_days between 0 and 365),
  shipping_cents int not null default 490 check (shipping_cents between 0 and 100000),
  maker_sticker text check (maker_sticker is null or maker_sticker in ('one_of_one','handmade','small_batch','made_in_city','made_in_collab','made_to_order')),
  batch_size int check (batch_size is null or batch_size between 1 and 9999),
  collab_maker_id text,
  status text not null default 'draft' check (status in ('live', 'draft')),
  private_for uuid references auth.users (id) on delete cascade,   -- private listing after a custom request
  created_at timestamptz not null default now(),
  restocked_at timestamptz,
  updated_at timestamptz not null default now()
);
create index products_maker_idx on public.products (maker_id);

-- ---------- posts ----------
create table public.posts (
  id text primary key default replace(gen_random_uuid()::text, '-', '') check (id ~ '^[a-zA-Z0-9_-]{1,64}$'),
  maker_id text not null references public.makers (id) on delete cascade,
  kind text not null check (kind in ('video', 'journal', 'in_progress')),
  caption text not null default '' check (char_length(caption) <= 2000),
  image_url text check (image_url is null or char_length(image_url) <= 500),
  seconds int check (seconds is null or seconds between 0 and 600),
  product_ids text[] not null default '{}' check (cardinality(product_ids) <= 12),
  show_as_story boolean not null default false,
  created_at timestamptz not null default now()
);
create index posts_maker_idx on public.posts (maker_id, created_at desc);

-- ---------- reviews (written by the server from delivered orders in phase 4; makers may reply) ----------
create table if not exists public.reviews (
  id text primary key,
  order_item_id text not null unique,
  maker_id text not null references public.makers (id) on delete cascade,
  product_id text not null,
  rating int not null check (rating between 1 and 5),
  text text not null default '' check (char_length(text) <= 2000),
  who text not null default '' check (char_length(who) <= 80),
  reply text check (reply is null or char_length(reply) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists reviews_maker_idx on public.reviews (maker_id, created_at desc);

-- ---------- maker applications ----------
create table public.maker_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) between 3 and 254),
  city text not null default '' check (char_length(city) <= 60),
  country text not null default '' check (char_length(country) <= 60),
  link text check (link is null or char_length(link) <= 300),
  categories text[] not null default '{}' check (categories <@ array['jewelry','ceramics','crochet','clothing','accessories','home','prints','other']),
  photos text[] not null default '{}' check (cardinality(photos) <= 8),
  about text not null default '' check (char_length(about) <= 3000),
  makes_itself boolean not null default false,
  pronouns text check (pronouns is null or pronouns in ('she', 'he', 'they')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  maker_id text references public.makers (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create unique index maker_applications_one_pending on public.maker_applications (user_id) where status = 'pending';

-- ---------- helpers ----------
create or replace function public.owns_maker(m text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.makers where id = m and owner_id = auth.uid());
$$;
create or replace function public.maker_is_live(m text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.makers where id = m and status = 'live');
$$;
-- old name from 0001, kept so nothing else breaks
create or replace function public.maker_is_public(m text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.maker_is_live(m);
$$;

-- Makers edit their own profile, but never identity, ownership, approval, payouts or counts.
create or replace function public.guard_maker_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_trusted() then
    new.id := old.id; new.slug := old.slug; new.owner_id := old.owner_id; new.status := old.status;
    new.live_at := old.live_at; new.followers_base := old.followers_base; new.reply_hours := old.reply_hours;
    new.stripe_account_id := old.stripe_account_id; new.payouts_connected := old.payouts_connected;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger guard_maker_fields before update on public.makers for each row execute function public.guard_maker_fields();

create or replace function public.guard_product_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_trusted() then
    new.id := old.id; new.maker_id := old.maker_id; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard_product_fields before update on public.products for each row execute function public.guard_product_fields();

-- Makers may only add or change their reply under a review.
create or replace function public.guard_review_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_trusted() then
    new.id := old.id; new.order_item_id := old.order_item_id; new.maker_id := old.maker_id; new.product_id := old.product_id;
    new.rating := old.rating; new.text := old.text; new.who := old.who; new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists guard_review_fields on public.reviews;
create trigger guard_review_fields before update on public.reviews for each row execute function public.guard_review_fields();

-- Follower counts for every maker (follows rows are private, the counts are not).
create or replace function public.maker_follower_counts()
returns table (maker_id text, followers bigint) language sql stable security definer set search_path = public as $$
  select m.id, m.followers_base + (select count(*) from public.follows f where f.maker_id = m.id)
  from public.makers m where m.status = 'live' or m.owner_id = auth.uid();
$$;

-- Go live: own maker, approved, profile done (one line, photo, 3 collage pieces) and 3 live pieces (same rule as the app).
create or replace function public.go_live()
returns boolean language plpgsql security definer set search_path = public as $$
declare m public.makers;
begin
  select * into m from public.makers where owner_id = auth.uid() order by created_at limit 1;
  if m.id is null or m.status <> 'approved' then return false; end if;
  if m.tagline = '' or m.portrait_url = '' or cardinality(m.collage) <> 3 then return false; end if;
  if (select count(*) from public.products p where p.maker_id = m.id and p.status = 'live' and p.private_for is null) < 3 then return false; end if;
  update public.makers set status = 'live', live_at = now() where id = m.id;
  return true;
end $$;

-- Admin: approve an application → a maker (hidden until Go live), owned by the applicant.
create or replace function public.approve_application(app uuid)
returns text language plpgsql security definer set search_path = public as $$
declare a public.maker_applications; base text; s text; i int := 2;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into a from public.maker_applications where id = app for update;
  if a.id is null or a.status <> 'pending' then return null; end if;
  base := regexp_replace(lower(translate(split_part(trim(a.name), ' ', 1),
    'ąčęėįšųūžĄČĘĖĮŠŲŪŽäöüßÄÖÜąćęłńóśźżĄĆĘŁŃÓŚŹŻāēīōūĀĒĪŌŪõÕ', 'aceeisuuzACEEISUUZaousAOUacelnoszzACELNOSZZaeiouAEIOUoO')), '[^a-z0-9]', '', 'g');
  if base = '' then base := 'maker'; end if;
  base := left(base, 30); s := base;
  while exists (select 1 from public.makers where id = s) loop s := base || i; i := i + 1; end loop;
  insert into public.makers (id, slug, owner_id, name, city, categories, pronouns, bio, portrait_url, cover_url, status, last_active_at)
  values (s, s, a.user_id, left(split_part(trim(a.name), ' ', 1), 40), left(a.city, 60), a.categories, coalesce(a.pronouns, 'they'),
          left(a.about, 2000), coalesce(a.photos[1], ''), coalesce(a.photos[2], a.photos[1], ''), 'approved', now());
  update public.maker_applications set status = 'approved', maker_id = s, reviewed_at = now() where id = app;
  return s;
end $$;

create or replace function public.reject_application(app uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.maker_applications set status = 'rejected', reviewed_at = now() where id = app and status = 'pending';
  return found;
end $$;

revoke all on function public.go_live(), public.approve_application(uuid), public.reject_application(uuid) from public, anon;
grant execute on function public.go_live(), public.approve_application(uuid), public.reject_application(uuid) to authenticated;
grant execute on function public.maker_follower_counts() to anon, authenticated;

-- ---------- row level security ----------
alter table public.makers enable row level security;
alter table public.products enable row level security;
alter table public.posts enable row level security;
alter table public.reviews enable row level security;
alter table public.maker_applications enable row level security;

grant select on public.makers, public.products, public.posts, public.reviews to anon, authenticated;
grant update on public.makers to authenticated;
grant insert, update, delete on public.products, public.posts to authenticated;
grant update on public.reviews to authenticated;
grant select, insert on public.maker_applications to authenticated;
revoke all on public.maker_applications from anon;

drop policy if exists "makers: read" on public.makers;
create policy "makers: read" on public.makers for select using (status = 'live' or owner_id = auth.uid() or public.is_admin());
drop policy if exists "makers: owner updates" on public.makers;
create policy "makers: owner updates" on public.makers for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "products: read" on public.products;
create policy "products: read" on public.products for select using (
  (status = 'live' and public.maker_is_live(maker_id) and (private_for is null or private_for = auth.uid()))
  or public.owns_maker(maker_id) or public.is_admin());
drop policy if exists "products: owner writes" on public.products;
create policy "products: owner writes" on public.products for all to authenticated
  using (public.owns_maker(maker_id) or public.is_admin()) with check (public.owns_maker(maker_id) or public.is_admin());

drop policy if exists "posts: read" on public.posts;
create policy "posts: read" on public.posts for select using (public.maker_is_live(maker_id) or public.owns_maker(maker_id) or public.is_admin());
drop policy if exists "posts: owner writes" on public.posts;
create policy "posts: owner writes" on public.posts for all to authenticated
  using (public.owns_maker(maker_id) or public.is_admin()) with check (public.owns_maker(maker_id) or public.is_admin());

drop policy if exists "reviews: read" on public.reviews;
create policy "reviews: read" on public.reviews for select using (public.maker_is_live(maker_id) or public.owns_maker(maker_id) or public.is_admin());
drop policy if exists "reviews: maker replies" on public.reviews;
create policy "reviews: maker replies" on public.reviews for update to authenticated
  using (public.owns_maker(maker_id)) with check (public.owns_maker(maker_id));

drop policy if exists "applications: own or admin reads" on public.maker_applications;
create policy "applications: own or admin reads" on public.maker_applications for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "applications: apply as yourself" on public.maker_applications;
create policy "applications: apply as yourself" on public.maker_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and maker_id is null and reviewed_at is null);

-- ---------- photos: images only, 15 MB max (upload rules per folder stay from 0001) ----------
update storage.buckets set file_size_limit = 15728640, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'media';

-- ---------- admins ----------
update public.profiles set role = 'admin' where id in (select id from auth.users where lower(email) = 'info@makerslift.com');

commit;
