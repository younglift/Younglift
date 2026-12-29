-- Messages test (after 0010). Everything is rolled back at the end (final RAISE). Run in the SQL editor.
do $$
declare admin_id uuid; b uuid; c uuid; d uuid; n int; ok boolean; t text;
begin
  select u.id into admin_id from auth.users u where lower(u.email) = 'info@makerslift.com';
  select id into b from public.profiles where id <> admin_id order by created_at limit 1;            -- buyer
  select id into c from public.profiles where id not in (admin_id, b) order by created_at limit 1;   -- maker
  select id into d from public.profiles where id not in (admin_id, b, c) order by created_at limit 1; -- stranger
  if d is null then raise exception 'FAIL need 4 accounts'; end if;
  insert into public.makers (id, slug, owner_id, name, status) values ('zz-test-shop', 'zz-test-shop', c, 'Test', 'live');
  insert into public.makers (id, slug, owner_id, name, status) values ('zz-test-hidden', 'zz-test-hidden', c, 'Hidden', 'approved');

  -- the maker can't write first
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', b, false, 'hi'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL maker wrote first'; end if;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', c, true, 'me'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL maker messaged own shop'; end if;
  reset role;

  -- buyer writes
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.messages (maker_id, buyer_id, from_buyer, body, created_at, sender_id) values ('zz-test-shop', b, true, 'Hello!', now() - interval '9 days', c);
  select sender_id::text into t from public.messages where maker_id = 'zz-test-shop'; if t <> b::text then raise exception 'FAIL sender not forced'; end if;
  select count(*) into n from public.messages where maker_id = 'zz-test-shop' and created_at < now() - interval '1 day'; if n <> 0 then raise exception 'FAIL created_at not forced'; end if;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', d, true, 'as d'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL wrote as another buyer'; end if;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', b, false, 'as maker'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL buyer wrote as maker'; end if;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-hidden', b, true, 'x'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL wrote to a shop that is not live'; end if;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', b, true, '   '); exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL empty message'; end if;
  ok := false; begin insert into public.messages (maker_id, buyer_id, from_buyer, body, attachment_path, attachment_kind) values ('zz-test-shop', b, true, '', 'zz-test-shop/' || d || '/x.png', 'image'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL attachment from another thread'; end if;
  insert into public.messages (maker_id, buyer_id, from_buyer, body, attachment_path, attachment_name, attachment_kind) values ('zz-test-shop', b, true, '', 'zz-test-shop/' || b || '/x.png', 'x.png', 'image');
  ok := false; begin update public.messages set body = 'edited' where maker_id = 'zz-test-shop'; get diagnostics n = row_count; if n = 0 then ok := true; end if; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL buyer edited a message'; end if;
  ok := false; begin delete from public.messages where maker_id = 'zz-test-shop'; get diagnostics n = row_count; if n = 0 then ok := true; end if; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL buyer deleted a message'; end if;
  insert into public.message_reads (maker_id, buyer_id) values ('zz-test-shop', b);
  ok := false; begin insert into public.message_reads (maker_id, buyer_id) values ('zz-test-shop', d); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL read marker on someone else''s thread'; end if;
  ok := false; begin perform * from public.chat_buyer_names('zz-test-shop'); get diagnostics n = row_count; if n = 0 then ok := true; end if; end;
  if not ok then raise exception 'FAIL buyer sees buyer names'; end if;
  reset role;

  -- the maker sees and answers
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.messages where maker_id = 'zz-test-shop'; if n <> 2 then raise exception 'FAIL maker sees % messages', n; end if;
  insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', b, false, 'Hi back');
  select count(*) into n from public.chat_buyer_names('zz-test-shop'); if n <> 1 then raise exception 'FAIL maker sees % buyer names', n; end if;
  reset role;

  -- a stranger sees nothing
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.messages where maker_id = 'zz-test-shop'; if n <> 0 then raise exception 'FAIL stranger sees % messages', n; end if;
  select count(*) into n from public.chat_buyer_names('zz-test-shop'); if n <> 0 then raise exception 'FAIL stranger sees buyer names'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  ok := false; begin select count(*) into n from public.messages; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL anon can read messages'; end if;
  reset role;

  -- the buyer sees the answer; spam brake
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.messages where buyer_id = b; if n <> 3 then raise exception 'FAIL buyer sees % messages', n; end if;
  ok := false;
  begin for i in 1..40 loop insert into public.messages (maker_id, buyer_id, from_buyer, body) values ('zz-test-shop', b, true, 'spam ' || i); end loop;
  exception when raise_exception then ok := true; end;
  if not ok then raise exception 'FAIL no spam brake'; end if;
  reset role;

  -- storage: only the thread's two people
  select count(*) into n from storage.buckets where id = 'chat' and not public; if n <> 1 then raise exception 'FAIL chat bucket not private'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not public.in_chat_folder('zz-test-shop/' || b || '/a.png') then raise exception 'FAIL buyer folder'; end if;
  if public.in_chat_folder('zz-test-shop/' || d || '/a.png') then raise exception 'FAIL other buyer folder'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not public.in_chat_folder('zz-test-shop/' || b || '/a.png') then raise exception 'FAIL maker folder'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.in_chat_folder('zz-test-shop/' || b || '/a.png') then raise exception 'FAIL stranger folder'; end if;
  reset role;

  raise exception 'MESSAGES_TEST_PASSED (rolled back)';
end $$;
