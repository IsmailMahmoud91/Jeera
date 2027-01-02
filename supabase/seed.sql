-- DEMO ONLY: made-up building numbers. Do not run this on the real project; the real
-- catalogue comes from the migrations.
-- Starter buildings. Project and sector names are real (public listings and the
-- New Cairo authority's Beit Al Watan handover schedule). Building numbers are
-- SAMPLE values, and the area of a few compounds is a best guess: replace both with
-- the real import before launch.
-- Every building starts with no group (members = 0); groups are created by real users.

insert into public.buildings (kind, building_label, place, subtitle, city, area, status, delivery, review_status, created_by) values
  ('standalone', 'عمارة ١٤٢', 'شمال بيت الوطن C', '', 'القاهرة الجديدة', 'بيت الوطن', 'under_construction', 'مارس ٢٠٢٦', 'approved', null),
  ('standalone', 'عمارة ٣٧', 'الحي الخامس B', '', 'القاهرة الجديدة', 'بيت الوطن', 'under_construction', 'أبريل ٢٠٢٦', 'approved', null),
  ('standalone', 'عمارة ٨٨', 'الحي السابع A', '', 'القاهرة الجديدة', 'بيت الوطن', 'under_construction', 'أبريل ٢٠٢٦', 'approved', null),
  ('standalone', 'عمارة ٢١٥', 'اللوتس G-H', '', 'القاهرة الجديدة', 'بيت الوطن', 'under_construction', 'أبريل ٢٠٢٦', 'approved', null),
  ('compound', 'عمارة ٤', 'Hyde Park Central', 'Hyde Park Developments', 'القاهرة الجديدة', 'التجمع السادس', 'under_construction', 'Q4 2029', 'approved', null),
  ('compound', 'عمارة ١٢', 'Creek Town', 'Khozam Developments', 'القاهرة الجديدة', 'التجمع الأول', 'under_construction', 'Q4 2026', 'approved', null),
  ('compound', 'عمارة ٧', 'The Marq Gardens', 'The Marq', 'القاهرة الجديدة', 'التجمع الخامس', 'under_construction', 'Q4 2026', 'approved', null),
  ('compound', 'عمارة ٩', 'O West', 'Orascom Development', '٦ أكتوبر', 'طريق الواحات', 'under_construction', 'Q2 2027', 'approved', null),
  ('compound', 'عمارة ٣', 'PX', 'Palm Hills', '٦ أكتوبر', 'مناطق أخرى', 'under_construction', 'Q4 2028', 'approved', null),
  ('compound', 'عمارة ٢', 'Jirian', '', 'الشيخ زايد', 'زايد الجديدة', 'under_construction', 'Q4 2030', 'approved', null),
  ('compound', 'عمارة ٥', 'Sky View 3', 'Amlak', 'الشيخ زايد', 'مناطق أخرى', 'under_construction', 'Q4 2029', 'approved', null),
  ('compound', 'عمارة ٢١', 'Aliva', 'Mountain View', 'القاهرة', 'مدينة المستقبل', 'under_construction', 'Q3 2029', 'approved', null),
  ('standalone', 'عمارة ١٨', 'النرجس ٣', '', 'القاهرة الجديدة', 'التجمع الخامس', 'delivered', null, 'approved', null),
  ('standalone', 'عمارة ٧', 'الحي التامن', '', 'الشيخ زايد', 'أحياء الشيخ زايد', 'delivered', null, 'approved', null)
on conflict do nothing;
