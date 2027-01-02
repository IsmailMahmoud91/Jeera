import { normalize } from './normalize';
import catalog from './catalog.json';
import type { Building, Developer, Project } from './types';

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

/** The same catalogue the database gets, generated from data/ by scripts/build-data.mjs. */
const developerId = (en: string) => `dev-${en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

export const SEED_DEVELOPERS: Developer[] = catalog.developers
  .map(({ en, ar, also, about }) => ({ id: developerId(en), name: ar, nameEn: en, also, about }))
  .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

export const SEED_PROJECTS: Project[] = catalog.projects.map((p, i) => ({
  id: `project-${i}`,
  kind: p.kind as Project['kind'],
  name: p.name,
  nameAr: p.nameAr,
  developer: SEED_DEVELOPERS.find((d) => d.nameEn === p.developer)?.name ?? '',
  developerId: p.developer ? developerId(p.developer) : undefined,
  status: (p.status ?? undefined) as Project['status'],
  city: p.city as Project['city'],
  area: p.area,
  needsStreet: p.street,
}));

/** The sample buildings take their project's developer. */
const SAMPLE_BUILDINGS: Building[] = RAW_BUILDINGS.map((b) => {
  const project = SEED_PROJECTS.find((p) => p.city === b.city && normalize(p.name) === normalize(b.place));
  return project
    ? { ...b, projectId: project.id, subtitle: project.developer, developerId: project.developerId }
    : { ...b, subtitle: '' };
});

/** Buildings a developer has published, the same ones the database gets. */
const PUBLISHED_BUILDINGS: Building[] = catalog.buildings.map((b, i) => ({
  id: `published-${i}`,
  kind: b.kind as Building['kind'],
  buildingLabel: b.label,
  place: b.place,
  subtitle: SEED_DEVELOPERS.find((d) => d.nameEn === b.developer)?.name ?? '',
  developerId: developerId(b.developer),
  projectId: SEED_PROJECTS.find((p) => p.city === b.city && p.name === b.place)?.id,
  city: b.city as Building['city'],
  area: b.area,
  status: (b.status ?? undefined) as Building['status'],
  members: 0,
}));

export const SEED_BUILDINGS: Building[] = [...SAMPLE_BUILDINGS, ...PUBLISHED_BUILDINGS];
