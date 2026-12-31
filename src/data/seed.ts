import type { Building } from './types';

/**
 * Demo seed. Project and sector names are real (collected from public listings and
 * the New Cairo authority's Beit Al Watan handover schedule). Building numbers and
 * member counts are SAMPLE values until the real database is imported.
 */
export const SEED_BUILDINGS: Building[] = [
  { id: 'bw-north-c-142', kind: 'beit_watan', buildingLabel: 'عمارة ١٤٢', place: 'شمال بيت الوطن C', subtitle: 'بيت الوطن · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'مارس ٢٠٢٦', members: 46 },
  { id: 'bw-5-b-37', kind: 'beit_watan', buildingLabel: 'عمارة ٣٧', place: 'الحي الخامس B', subtitle: 'بيت الوطن · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'أبريل ٢٠٢٦', members: 31 },
  { id: 'bw-7-a-88', kind: 'beit_watan', buildingLabel: 'عمارة ٨٨', place: 'الحي السابع A', subtitle: 'بيت الوطن · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'أبريل ٢٠٢٦', members: 0 },
  { id: 'bw-lotus-215', kind: 'beit_watan', buildingLabel: 'عمارة ٢١٥', place: 'اللوتس G-H', subtitle: 'بيت الوطن · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'أبريل ٢٠٢٦', members: 0 },
  { id: 'hpc-4', kind: 'compound', buildingLabel: 'عمارة ٤', place: 'Hyde Park Central', subtitle: 'التجمع السادس · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'Q4 2029', members: 22 },
  { id: 'creek-town-12', kind: 'compound', buildingLabel: 'عمارة ١٢', place: 'Creek Town', subtitle: 'التجمع الأول · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'Q4 2026', members: 58 },
  { id: 'marq-gardens-7', kind: 'compound', buildingLabel: 'عمارة ٧', place: 'The Marq Gardens', subtitle: 'التجمع الخامس · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'under_construction', delivery: 'Q4 2026', members: 0 },
  { id: 'owest-9', kind: 'compound', buildingLabel: 'عمارة ٩', place: 'O West', subtitle: 'Orascom · ٦ أكتوبر', area: '٦ أكتوبر', status: 'under_construction', delivery: 'Q2 2027', members: 40 },
  { id: 'px-3', kind: 'compound', buildingLabel: 'عمارة ٣', place: 'PX', subtitle: 'Palm Hills · ٦ أكتوبر', area: '٦ أكتوبر', status: 'under_construction', delivery: 'Q4 2028', members: 0 },
  { id: 'jirian-2', kind: 'compound', buildingLabel: 'عمارة ٢', place: 'Jirian', subtitle: 'زايد الجديدة · الشيخ زايد', area: 'الشيخ زايد', status: 'under_construction', delivery: 'Q4 2030', members: 17 },
  { id: 'skyview3-5', kind: 'compound', buildingLabel: 'عمارة ٥', place: 'Sky View 3', subtitle: 'Amlak · الشيخ زايد', area: 'الشيخ زايد', status: 'under_construction', delivery: 'Q4 2029', members: 0 },
  { id: 'aliva-21', kind: 'compound', buildingLabel: 'عمارة ٢١', place: 'Aliva', subtitle: 'مدينة المستقبل · القاهرة', area: 'القاهرة', status: 'under_construction', delivery: 'Q3 2029', members: 35 },
  { id: 'narges3-18', kind: 'standalone', buildingLabel: 'عمارة ١٨', place: 'النرجس ٣', subtitle: 'التجمع الخامس · القاهرة الجديدة', area: 'القاهرة الجديدة', status: 'delivered', members: 12 },
  { id: 'zayed-h8-7', kind: 'standalone', buildingLabel: 'عمارة ٧', place: 'الحي التامن', subtitle: 'الشيخ زايد', area: 'الشيخ زايد', status: 'delivered', members: 0 },
];

/** Placeholder invite shown in demo mode after approval. Not a real group. */
export const DEMO_INVITE_LINK = 'https://chat.whatsapp.com/';
