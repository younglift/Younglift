-- Phase 2 permissions test. Everything is rolled back at the end (final RAISE). Run in the SQL editor.
do $$
declare admin_id uuid; b uuid; c uuid; n int; ok boolean; app uuid; mk text; r text; t text;
begin
  select u.id into admin_id from auth.users u where lower(u.email) = 'info@makerslift.com';
  select id into b from public.profiles where id <> admin_id order by created_at limit 1;
  select id into c from public.profiles where id not in (admin_id, b) order by created_at limit 1;
  if admin_id is null or b is null or c is null then raise exception 'FAIL need 3 users'; end if;
  select role into r from public.profiles where id = admin_id; if r <> 'admin' then raise exception 'FAIL info@ is not admin (%)', r; end if;

  -- anon: live catalog only, no writes, no applications
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  select count(*) into n from public.makers;   if n <> 4 then raise exception 'FAIL anon sees % makers', n; end if;
  select count(*) into n from public.products; if n <> 18 then raise exception 'FAIL anon sees % products (draft must be hidden)', n; end if;
  select count(*) into n from public.maker_follower_counts(); if n <> 4 then raise exception 'FAIL follower counts %', n; end if;
  ok := false; begin insert into public.products (maker_id, title, price_cents) values ('inez', 'x', 1); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL anon inserted a product'; end if;
  ok := false; begin select count(*) into n from public.maker_applications; exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL anon reads applications'; end if;
  reset role;

  -- B: not an owner, applies
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.makers set tagline = 'hacked' where id = 'inez'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL B edited inez'; end if;
  update public.products set price_cents = 1 where id = 'necklace'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL B changed a price'; end if;
  ok := false; begin insert into public.products (maker_id, title, price_cents) values ('inez', 'x', 1); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL B added a piece to inez'; end if;
  ok := false; begin insert into public.maker_applications (name, email, status) values ('Evil', 'e@x.lt', 'approved'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL B self-approved'; end if;
  insert into public.maker_applications (name, email, city, categories, photos, about, makes_itself)
    values ('Rūta Test', 'r@x.lt', 'Vilnius', array['ceramics'], array['/img/dish.jpg', '/img/plates.jpg'], 'Bowls', true) returning id into app;
  ok := false; begin insert into public.maker_applications (name, email) values ('Again', 'r@x.lt'); exception when unique_violation then ok := true; end;
  if not ok then raise exception 'FAIL two pending applications'; end if;
  ok := false; begin perform public.approve_application(app); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL B approved own application'; end if;
  update public.profiles set role = 'admin' where id = b;
  reset role;
  select role into r from public.profiles where id = b; if r <> 'buyer' then raise exception 'FAIL B made itself %', r; end if;

  -- C: can't see B's application
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.maker_applications; if n <> 0 then raise exception 'FAIL C sees % applications', n; end if;
  reset role;

  -- admin approves
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.maker_applications where id = app; if n <> 1 then raise exception 'FAIL admin cannot see application'; end if;
  mk := public.approve_application(app);
  if mk <> 'ruta' then raise exception 'FAIL slug %', mk; end if;
  if public.approve_application(app) is not null then raise exception 'FAIL approved twice'; end if;
  reset role;

  -- B is now owner of a hidden maker
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.makers where id = mk; if n <> 1 then raise exception 'FAIL B cannot see own maker'; end if;
  update public.makers set tagline = 'Bowls from local clay', status = 'live', followers_base = 99999 where id = mk;
  select status into t from public.makers where id = mk; if t <> 'approved' then raise exception 'FAIL B set status itself'; end if;
  if public.go_live() then raise exception 'FAIL went live without pieces'; end if;
  insert into public.products (id, maker_id, title, price_cents, status, images) values ('t1', mk, 'Bowl 1', 3000, 'live', array['/img/dish.jpg']), ('t2', mk, 'Bowl 2', 3000, 'live', array['/img/dish.jpg']), ('t3', mk, 'Bowl 3', 3000, 'live', array['/img/dish.jpg']);
  update public.products set maker_id = 'inez' where id = 't1';
  select maker_id into t from public.products where id = 't1'; if t <> mk then raise exception 'FAIL moved a piece to another maker'; end if;
  if public.go_live() then raise exception 'FAIL went live without collage'; end if;
  update public.makers set collage = array['t1','t2','t3'] where id = mk;
  if not public.go_live() then raise exception 'FAIL could not go live'; end if;
  select followers_base into n from public.makers where id = mk; if n <> 0 then raise exception 'FAIL followers_base changed'; end if;
  insert into public.products (id, maker_id, title, price_cents, status, private_for) values ('priv', mk, 'For C', 5000, 'live', c);
  reset role;

  -- others see the new maker now; the private piece only for C
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  select count(*) into n from public.makers where id = mk; if n <> 1 then raise exception 'FAIL anon cannot see live maker'; end if;
  select count(*) into n from public.products where id = 'priv'; if n <> 0 then raise exception 'FAIL anon sees private piece'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.products where id = 'priv'; if n <> 1 then raise exception 'FAIL C cannot see own private piece'; end if;
  update public.reviews set reply = 'x' where id = 'r1'; get diagnostics n = row_count; if n <> 0 then raise exception 'FAIL C replied to a review'; end if;
  reset role;

  raise exception 'CATALOG_RLS_TEST_PASSED (rolled back)';
end $$;
