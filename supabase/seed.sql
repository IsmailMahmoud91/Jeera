-- Starter buildings. Project and sector names are real (public listings and the
-- New Cairo authority's Beit Al Watan handover schedule). Building numbers are
-- SAMPLE values: replace them with the real import before launch.
-- Every building starts with no group (members = 0); groups are created by real users.

insert into public.buildings (kind, building_label, place, subtitle, area, status, delivery, review_status, created_by) values
  ('beit_watan', 'عمارة ١٤٢', 'شمال بيت الوطن C', 'بيت الوطن · القاهرة الجديدة', 'القاهرة الجديدة', 'under_construction', 'مارس ٢٠٢٦', 'approved', null),
  ('beit_watan', 'عمارة ٣٧',  'الحي الخامس B',    'بيت الوطن · القاهرة الجديدة', 'القاهرة الجديدة', 'under_construction', 'أبريل ٢٠٢٦', 'approved', null),
  ('beit_watan', 'عمارة ٨٨',  'الحي السابع A',    'بيت الوطن · القاهرة الجديدة', 'القاهرة الجديدة', 'under_construction', 'أبريل ٢٠٢٦', 'approved', null),
  ('beit_watan', 'عمارة ٢١٥', 'اللوتس G-H',       'بيت الوطن · القاهرة الجديدة', 'القاهرة الجديدة', 'under_construction', 'أبريل ٢٠٢٦', 'approved', null),
  ('compound',   'عمارة ٤',   'Hyde Park Central', 'التجمع السادس · القاهرة الجديدة', 'القاهرة الجديدة', 'under_construction', 'Q4 2029', 'approved', null),
  ('compound',   'عمارة ١٢',  'Creek Town',        'التجمع الأول · القاهرة الجديدة',  'القاهرة الجديدة', 'under_construction', 'Q4 2026', 'approved', null),
  ('compound',   'عمارة ٧',   'The Marq Gardens',  'التجمع الخامس · القاهرة الجديدة', 'القاهرة الجديدة', 'under_construction', 'Q4 2026', 'approved', null),
  ('compound',   'عمارة ٩',   'O West',            'Orascom · ٦ أكتوبر',             '٦ أكتوبر',        'under_construction', 'Q2 2027', 'approved', null),
  ('compound',   'عمارة ٣',   'PX',                'Palm Hills · ٦ أكتوبر',          '٦ أكتوبر',        'under_construction', 'Q4 2028', 'approved', null),
  ('compound',   'عمارة ٢',   'Jirian',            'زايد الجديدة · الشيخ زايد',      'الشيخ زايد',      'under_construction', 'Q4 2030', 'approved', null),
  ('compound',   'عمارة ٥',   'Sky View 3',        'Amlak · الشيخ زايد',             'الشيخ زايد',      'under_construction', 'Q4 2029', 'approved', null),
  ('compound',   'عمارة ٢١',  'Aliva',             'مدينة المستقبل · القاهرة',       'القاهرة',         'under_construction', 'Q3 2029', 'approved', null),
  ('standalone', 'عمارة ١٨',  'النرجس ٣',          'التجمع الخامس · القاهرة الجديدة', 'القاهرة الجديدة', 'delivered', null, 'approved', null),
  ('standalone', 'عمارة ٧',   'الحي التامن',       'الشيخ زايد',                     'الشيخ زايد',      'delivered', null, 'approved', null)
on conflict do nothing;
