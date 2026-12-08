-- Studio v2 test (after 0007). Everything is rolled back at the end (final RAISE). Run in the SQL editor.
do $$
declare admin_id uuid; b uuid; c uuid; n int; ok boolean; r jsonb; mk text; mk_c text; app uuid; t text;
  shop jsonb := '{"name":"Rūta","shopName":"Rūta Clay","city":"Vilnius","categories":["ceramics"],"portraitUrl":"/img/ula.jpg","about":"Bowls from local clay.","link":"@ruta"}';
  three jsonb := '[{"title":"Bowl 1","priceCents":3000,"imageUrl":"/img/dish.jpg"},{"title":"Bowl 2","priceCents":4000,"imageUrl":"/img/plates.jpg"},{"title":"Bowl 3","priceCents":5000,"imageUrl":"/img/candle.jpg"}]';
begin
  select u.id into admin_id from auth.users u where lower(u.email) = 'info@makerslift.com';
  select id into b from public.profiles where id <> admin_id order by created_at limit 1;
  select id into c from public.profiles where id not in (admin_id, b) order by created_at limit 1;
  if exists (select 1 from public.makers where owner_id in (b, c)) then raise exception 'FAIL test users already have shops'; end if;

  -- B applies
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; begin perform public.submit_shop(shop, '[{"title":"x","priceCents":100,"imageUrl":"/img/dish.jpg"}]', true); exception when invalid_parameter_value then ok := true; end;
  if not ok then raise exception 'FAIL shop with 1 piece accepted'; end if;
  ok := false; begin perform public.submit_shop(shop, three, false); exception when invalid_parameter_value then ok := true; end;
  if not ok then raise exception 'FAIL shop without "I make these myself" accepted'; end if;
  ok := false; begin perform public.submit_shop(shop - 'portraitUrl', three, true); exception when invalid_parameter_value then ok := true; end;
  if not ok then raise exception 'FAIL shop without photo accepted'; end if;
  r := public.submit_shop(shop, three, true);
  mk := r->>'makerId'; app := (r->>'applicationId')::uuid;
  if mk <> 'ruta' then raise exception 'FAIL slug %', mk; end if;
  select status into t from public.makers where id = mk; if t <> 'applied' then raise exception 'FAIL status %', t; end if;
  select count(*) into n from public.products where maker_id = mk; if n <> 3 then raise exception 'FAIL B sees % own pieces', n; end if;
  ok := false; begin perform public.submit_shop(shop, three, true); exception when unique_violation then ok := true; end;
  if not ok then raise exception 'FAIL second shop'; end if;
  ok := false; begin insert into public.maker_applications (name, email) values ('x', 'x@x.lt'); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL direct application insert'; end if;
  if public.go_live() then raise exception 'FAIL went live while applied'; end if;
  update public.makers set payouts_connected = true, status = 'live' where id = mk;
  reset role;
  select status into t from public.makers where id = mk; if t <> 'applied' then raise exception 'FAIL B changed status'; end if;
  select payouts_connected::text into t from public.makers where id = mk; if t <> 'false' then raise exception 'FAIL B faked payouts'; end if;

  -- others don't see the hidden shop
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  select count(*) into n from public.makers where id = mk; if n <> 0 then raise exception 'FAIL anon sees applied shop'; end if;
  select count(*) into n from public.products where maker_id = mk; if n <> 0 then raise exception 'FAIL anon sees applied pieces'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.makers where id = mk; if n <> 0 then raise exception 'FAIL C sees B shop'; end if;
  ok := false; begin perform public.approve_application(app); exception when insufficient_privilege then ok := true; end;
  if not ok then raise exception 'FAIL C approved'; end if;
  -- C applies too, will be rejected
  r := public.submit_shop(jsonb_set(jsonb_set(shop, '{name}', '"Ona Test"'), '{shopName}', '"Ona Wood"'), three, true);
  mk_c := r->>'makerId';
  reset role;

  -- admin sees both shops, approves B, rejects C
  perform set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.makers where id in (mk, mk_c); if n <> 2 then raise exception 'FAIL admin sees % shops', n; end if;
  select count(*) into n from public.products where maker_id = mk; if n <> 3 then raise exception 'FAIL admin sees % pieces', n; end if;
  if public.approve_application(app) <> mk then raise exception 'FAIL approve'; end if;
  if not public.reject_application((select id from public.maker_applications where maker_id = mk_c)) then raise exception 'FAIL reject'; end if;
  reset role;
  select status into t from public.makers where id = mk; if t <> 'approved' then raise exception 'FAIL approved status %', t; end if;
  select status into t from public.makers where id = mk_c; if t <> 'rejected' then raise exception 'FAIL rejected status %', t; end if;

  -- B: approved, but no payouts yet → can't go live; with payouts (set by the server later) → live
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.go_live() then raise exception 'FAIL live without payouts'; end if;
  reset role;
  update public.makers set payouts_connected = true where id = mk;   -- what the Stripe webhook will do
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not public.go_live() then raise exception 'FAIL could not go live'; end if;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
  select count(*) into n from public.products where maker_id = mk; if n <> 3 then raise exception 'FAIL anon sees % live pieces', n; end if;
  select count(*) into n from public.makers where id = mk_c; if n <> 0 then raise exception 'FAIL anon sees rejected shop'; end if;
  reset role;

  raise exception 'STUDIO_V2_TEST_PASSED (rolled back)';
end $$;
