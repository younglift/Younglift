-- 0006 (2026-12-08) · The application form allows 3–10 photos (B2); 0003 allowed 8. Now 10.
alter table public.maker_applications drop constraint if exists maker_applications_photos_check;
alter table public.maker_applications add constraint maker_applications_photos_check check (cardinality(photos) <= 10);
