import { normalize } from './normalize';
import type { Building, Developer } from './types';

/**
 * Demo seed. Project and sector names are real (collected from public listings and
 * the New Cairo authority's Beit Al Watan handover schedule). Building numbers and
 * member counts are SAMPLE values until the real database is imported. Which area a
 * compound falls in is a best guess for a few of them and needs checking.
 */
const RAW_BUILDINGS: Building[] = [
  { id: 'bw-north-c-142', kind: 'standalone', buildingLabel: 'عمارة ١٤٢', place: 'شمال بيت الوطن C', subtitle: '', city: 'القاهرة الجديدة', area: 'بيت الوطن', status: 'under_construction', delivery: 'مارس ٢٠٢٦', members: 46 },
  { id: 'bw-5-b-37', kind: 'standalone', buildingLabel: 'عمارة ٣٧', place: 'الحي الخامس B', subtitle: '', city: 'القاهرة الجديدة', area: 'بيت الوطن', status: 'under_construction', delivery: 'أبريل ٢٠٢٦', members: 31 },
  { id: 'bw-7-a-88', kind: 'standalone', buildingLabel: 'عمارة ٨٨', place: 'الحي السابع A', subtitle: '', city: 'القاهرة الجديدة', area: 'بيت الوطن', status: 'under_construction', delivery: 'أبريل ٢٠٢٦', members: 0 },
  { id: 'bw-lotus-215', kind: 'standalone', buildingLabel: 'عمارة ٢١٥', place: 'اللوتس G-H', subtitle: '', city: 'القاهرة الجديدة', area: 'بيت الوطن', status: 'under_construction', delivery: 'أبريل ٢٠٢٦', members: 0 },
  { id: 'hpc-4', kind: 'compound', buildingLabel: 'عمارة ٤', place: 'Hyde Park Central', subtitle: 'Hyde Park Developments', city: 'القاهرة الجديدة', area: 'التجمع السادس', status: 'under_construction', delivery: 'Q4 2029', members: 22 },
  { id: 'creek-town-12', kind: 'compound', buildingLabel: 'عمارة ١٢', place: 'Creek Town', subtitle: 'Khozam Developments', city: 'القاهرة الجديدة', area: 'التجمع الأول', status: 'under_construction', delivery: 'Q4 2026', members: 58 },
  { id: 'marq-gardens-7', kind: 'compound', buildingLabel: 'عمارة ٧', place: 'The Marq Gardens', subtitle: 'The Marq', city: 'القاهرة الجديدة', area: 'التجمع الخامس', status: 'under_construction', delivery: 'Q4 2026', members: 0 },
  { id: 'owest-9', kind: 'compound', buildingLabel: 'عمارة ٩', place: 'O West', subtitle: 'Orascom Development', city: '٦ أكتوبر', area: 'طريق الواحات', status: 'under_construction', delivery: 'Q2 2027', members: 40 },
  { id: 'px-3', kind: 'compound', buildingLabel: 'عمارة ٣', place: 'PX', subtitle: 'Palm Hills', city: '٦ أكتوبر', area: 'مناطق أخرى', status: 'under_construction', delivery: 'Q4 2028', members: 0 },
  { id: 'jirian-2', kind: 'compound', buildingLabel: 'عمارة ٢', place: 'Jirian', subtitle: '', city: 'الشيخ زايد', area: 'زايد الجديدة', status: 'under_construction', delivery: 'Q4 2030', members: 17 },
  { id: 'skyview3-5', kind: 'compound', buildingLabel: 'عمارة ٥', place: 'Sky View 3', subtitle: 'Amlak', city: 'الشيخ زايد', area: 'مناطق أخرى', status: 'under_construction', delivery: 'Q4 2029', members: 0 },
  { id: 'aliva-21', kind: 'compound', buildingLabel: 'عمارة ٢١', place: 'Aliva', subtitle: 'Mountain View', city: 'القاهرة', area: 'مدينة المستقبل', status: 'under_construction', delivery: 'Q3 2029', members: 35 },
  { id: 'narges3-18', kind: 'standalone', buildingLabel: 'عمارة ١٨', place: 'النرجس ٣', subtitle: '', city: 'القاهرة الجديدة', area: 'التجمع الخامس', status: 'delivered', members: 12 },
  { id: 'zayed-h8-7', kind: 'standalone', buildingLabel: 'عمارة ٧', place: 'الحي التامن', subtitle: '', city: 'الشيخ زايد', area: 'أحياء الشيخ زايد', status: 'delivered', members: 0 },
];

/** Placeholder invite shown in demo mode after approval. Not a real group. */
export const DEMO_INVITE_LINK = 'https://chat.whatsapp.com/';

/** A starting list. Keep in sync with the rows inserted in supabase/migrations/0006_developers.sql. */
const DEVELOPER_NAMES: [en: string, ar: string][] = [
  ['Palm Hills', 'بالم هيلز'],
  ['SODIC', 'سوديك'],
  ['Emaar Misr', 'إعمار مصر'],
  ['Talaat Moustafa Group', 'طلعت مصطفى'],
  ['Mountain View', 'ماونتن ڤيو'],
  ['Hyde Park Developments', 'هايد بارك'],
  ['Orascom Development', 'أوراسكوم للتنمية'],
  ['Ora Developers', 'أورا'],
  ['Hassan Allam Properties', 'حسن علام'],
  ['Madinet Masr', 'مدينة مصر'],
  ['Tatweer Misr', 'تطوير مصر'],
  ['Al Ahly Sabbour', 'الأهلي صبور'],
  ['Misr Italia Properties', 'مصر إيطاليا'],
  ['La Vista Developments', 'لافيستا'],
  ['Marakez', 'مراكز'],
  ['City Edge Developments', 'سيتي إيدج'],
  ['LMD', 'إل إم دي'],
  ['IL Cazar Developments', 'الكازار'],
  ['Dorra Group', 'درة'],
  ['Iwan Developments', 'إيوان'],
  ['Al Marasem Development', 'المراسم'],
  ['New Giza', 'نيو جيزة'],
  ['Inertia', 'إنرشيا'],
  ['Khozam Developments', 'خزام'],
  ['The Marq', 'ذا مارك'],
  ['Amlak', 'أملاك'],
];

export const SEED_DEVELOPERS: Developer[] = DEVELOPER_NAMES.map(([en, ar]) => ({
  id: `dev-${en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  name: ar,
  nameEn: en,
})).sort((a, b) => a.name.localeCompare(b.name, 'ar'));

/** The sample buildings name their developer in English; link each to its row. */
export const SEED_BUILDINGS: Building[] = RAW_BUILDINGS.map((b) => {
  const developer = SEED_DEVELOPERS.find((d) => normalize(d.nameEn) === normalize(b.subtitle));
  return developer ? { ...b, subtitle: developer.name, developerId: developer.id } : b;
});
