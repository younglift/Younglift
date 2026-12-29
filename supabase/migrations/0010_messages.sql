-- 0010: messages between buyers and makers (phase 3, 2026-12-29).
-- One thread = one buyer + one maker. A buyer writes to a live shop; the shop's owner answers buyers who wrote first.
-- Messages can't be edited or deleted by users. Attachments (photos, PDF, TXT) sit in the private "chat" bucket
-- under <maker_id>/<buyer_id>/, readable only by the two people in that thread.
begin;

-- The old 0001 table (never used, FKs dropped in 0003) goes.
drop table if exists public.messages cascade;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  maker_id text not null references public.makers (id) on delete cascade,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  from_buyer boolean not null,
  sender_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  product_id text references public.products (id) on delete set null,
  attachment_path text check (attachment_path is null or char_length(attachment_path) <= 300),
  attachment_name text check (attachment_name is null or char_length(attachment_name) <= 200),
  attachment_kind text check (attachment_kind is null or attachment_kind in ('image', 'file')),
  created_at timestamptz not null default now(),
  constraint messages_not_empty check (char_length(btrim(body)) > 0 or attachment_path is not null),
  constraint messages_attachment_whole check ((attachment_path is null) = (attachment_kind is null))
);
create index messages_thread_idx on public.messages (maker_id, buyer_id, created_at);
create index messages_buyer_idx on public.messages (buyer_id, created_at);

-- Who read a thread up to when (per person, so unread dots follow you to every device).
create table public.message_reads (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  maker_id text not null references public.makers (id) on delete cascade,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, maker_id, buyer_id)
);

create or replace function public.owns_maker(m text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.makers where id = m and owner_id = auth.uid());
$$;

-- Server time, the right sender, the right side, an attachment only inside its own thread folder, and a spam brake.
create or replace function public.guard_message()
returns trigger language plpgsql security invoker set search_path = public as $$
declare recent int;
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    new.created_at := now();
    new.sender_id := auth.uid();
    if new.from_buyer then
      if new.buyer_id is distinct from auth.uid() then raise exception 'not your thread' using errcode = '42501'; end if;
      if public.owns_maker(new.maker_id) then raise exception 'you can''t message your own shop' using errcode = '42501'; end if;
      if not exists (select 1 from public.makers where id = new.maker_id and status = 'live' and not is_demo) then raise exception 'this shop is not open' using errcode = '42501'; end if;
    else
      if not public.owns_maker(new.maker_id) then raise exception 'not your shop' using errcode = '42501'; end if;
      if not exists (select 1 from public.messages where maker_id = new.maker_id and buyer_id = new.buyer_id and from_buyer) then
        raise exception 'the buyer writes first' using errcode = '42501';
      end if;
    end if;
    if new.attachment_path is not null and split_part(new.attachment_path, '/', 1) || '/' || split_part(new.attachment_path, '/', 2) <> new.maker_id || '/' || new.buyer_id::text then
      raise exception 'attachment from another thread' using errcode = '42501';
    end if;
    select count(*) into recent from public.messages where sender_id = auth.uid() and created_at > now() - interval '1 minute';
    if recent >= 30 then raise exception 'too many messages, wait a minute' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger messages_guard before insert on public.messages for each row execute function public.guard_message();

alter table public.messages enable row level security;
alter table public.message_reads enable row level security;

create policy "messages: the two people in the thread read it" on public.messages for select to authenticated
  using (buyer_id = auth.uid() or public.owns_maker(maker_id) or public.is_admin());
create policy "messages: buyer writes, shop owner answers" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and ((from_buyer and buyer_id = auth.uid()) or (not from_buyer and public.owns_maker(maker_id))));

create policy "message_reads: own" on public.message_reads for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and (buyer_id = auth.uid() or public.owns_maker(maker_id)));

revoke all on public.messages, public.message_reads from anon;
grant select, insert on public.messages to authenticated;
grant select, insert, update, delete on public.message_reads to authenticated;

-- The shop owner sees the first name of buyers who wrote to the shop (never their email).
create or replace function public.chat_buyer_names(m text)
returns table (buyer_id uuid, first_name text) language sql stable security definer set search_path = public as $$
  select distinct on (x.buyer_id) x.buyer_id,
    nullif(split_part(btrim(case when p.name = split_part(u.email, '@', 1) then '' else p.name end), ' ', 1), '')
  from public.messages x
  join auth.users u on u.id = x.buyer_id
  left join public.profiles p on p.id = x.buyer_id
  where x.maker_id = m and public.owns_maker(m);
$$;
revoke all on function public.chat_buyer_names(text) from public, anon;
grant execute on function public.chat_buyer_names(text) to authenticated;

-- Live updates (Supabase Realtime respects the select policy above).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ---------- private attachments ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'text/plain'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.in_chat_folder(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select (storage.foldername(path))[2] = auth.uid()::text or public.owns_maker((storage.foldername(path))[1]);
$$;

drop policy if exists "chat: thread members upload" on storage.objects;
drop policy if exists "chat: thread members read" on storage.objects;
create policy "chat: thread members upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and public.in_chat_folder(name));
create policy "chat: thread members read" on storage.objects for select to authenticated
  using (bucket_id = 'chat' and public.in_chat_folder(name));

commit;
