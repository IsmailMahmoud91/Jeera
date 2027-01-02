import areas from '../../data/areas.json';

/** How the building is organised. Where it is (e.g. Beit Al Watan) is the area, not the kind. */
export type BuildingKind = 'compound' | 'standalone';
export type BuildingStatus = 'under_construction' | 'delivered';

/** A group always belongs to exactly one building, never to an area or a land plot. */
export interface Building {
  id: string;
  kind: BuildingKind;
  /** e.g. "عمارة ١٤٢" */
  buildingLabel: string;
  /** Compound name, or the sector / district for a standalone building, e.g. "شمال بيت الوطن C" */
  place: string;
  /** The developer's name as shown to people, or empty when the building has none. */
  subtitle: string;
  developerId?: string;
  projectId?: string;
  /** City, then the area inside it. An area name can repeat across cities (e.g. بيت الوطن). */
  city: City;
  area: string;
  /** Left out when the source does not say. */
  status?: BuildingStatus;
  /** Free text: "Q4 2029" or "مارس ٢٠٢٦" */
  delivery?: string;
  /** Verified members in the building's group. 0 means no group yet. */
  members: number;
}

export const CITIES = [
  'القاهرة الجديدة',
  'القاهرة',
  'الجيزة',
  'الشيخ زايد',
  '٦ أكتوبر',
  'العاصمة الجديدة',
  'القليوبية',
] as const;
export type City = (typeof CITIES)[number];

export const OTHER_AREA = 'مناطق أخرى';

/** Areas inside each city, from data/areas.json. The database gets the same list (scripts/build-data.mjs). */
export const CITY_AREAS: Record<City, readonly string[]> = areas;

/** "بيت الوطن · القاهرة الجديدة", or just the city when the area is not one of ours. */
export const locationLine = (b: { city: City; area: string }) =>
  b.area === OTHER_AREA ? b.city : `${b.area} · ${b.city}`;

/** What the person has in the building. Keep in sync with the unit_type check in supabase/migrations. */
export const UNIT_TYPES = [
  'شقة',
  'دوبلكس',
  'فيلا',
  'روف',
  'استوديو',
  'بنتهاوس',
  'تاون هاوس',
  'محل',
  'مكتب أو عيادة',
] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const ROLES = ['مالك', 'مشتري بالتقسيط', 'مستأجر', 'مؤجّر', 'شريك', 'وكيل'] as const;
export type Role = (typeof ROLES)[number];

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface JoinRequest {
  id: string;
  buildingId: string;
  /** "join" an existing group, or "create" the first group and become its admin */
  mode: 'join' | 'create';
  unitType: UnitType;
  unit: string;
  role: Role;
  proofUri: string;
  status: RequestStatus;
  rejectReason?: string;
  createdAt: number;
}

export interface NewRequestInput {
  buildingId: string;
  mode: 'join' | 'create';
  unitType: UnitType;
  unit: string;
  role: Role;
  proofUri: string;
}

/** A real-estate developer. Keep in sync with public.developers in supabase/migrations. */
export interface Developer {
  id: string;
  /** The name people see: Arabic when we have it. */
  name: string;
  /** As the company writes it, e.g. "Palm Hills". */
  nameEn: string;
  /** Other names people use for the company. Searched, never shown. */
  also?: string;
  /** What they build, for companies known for single buildings rather than compounds. */
  about?: string;
}

/**
 * What people search for first: a compound, or a district of individually built buildings.
 * Their own building is opened inside it by number, because no list of building numbers exists.
 */
export interface Project {
  id: string;
  kind: BuildingKind;
  /** As it is written on the gate: usually English for a compound. */
  name: string;
  nameAr: string;
  developer: string;
  developerId?: string;
  status?: 'delivered' | 'partial' | 'under_construction';
  city: City;
  area: string;
  /** An ordinary city area, where a building needs its street as well as its number. */
  needsStreet: boolean;
}

/** Keeps "97 Hills" in its own order inside Arabic text, which would turn it into "Hills 97". */
export const ltr = (text: string) => `\u2066${text}\u2069`;

/** What the home screen's directory lists, with how much is inside each entry. */
export interface AreaSummary {
  city: City;
  area: string;
  compounds: number;
  districts: number;
  buildings: number;
}
export interface DeveloperSummary extends Developer {
  projects: number;
  buildings: number;
}
export interface Directory {
  areas: AreaSummary[];
  developers: DeveloperSummary[];
}

/** An area's name for people; what we could not place yet is the rest of its city. */
export const areaName = (a: { city: City; area: string }) => (a.area === OTHER_AREA ? `باقي ${a.city}` : a.area);

export interface ProjectPage {
  projects: Project[];
  total: number;
}

export const STRUCTURES = ['عمارة', 'فيلا', 'برج'] as const;
export type Structure = (typeof STRUCTURES)[number];

export interface OpenBuildingInput {
  projectId: string;
  structure: Structure;
  number: string;
  street?: string;
  status?: BuildingStatus;
  /** Who built it, for a building outside a compound. */
  developerId?: string;
}

/** The names a building gets, as public.open_building() writes them. null when something is missing. */
export const toBuildingNames = (project: Project, input: Omit<OpenBuildingInput, 'projectId'>) => {
  const number = input.number.trim().replace(/\s+/g, ' ').replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  const street = (input.street ?? '').trim().replace(/\s+/g, ' ').replace(/^شارع /, '');
  if (!/^[٠-٩A-Za-zء-ي][٠-٩A-Za-zء-ي /-]{0,11}$/.test(number)) return null;
  if (project.needsStreet && street.length < 2) return null;
  return {
    label: `${input.structure} ${number}`,
    place: project.needsStreet ? `شارع ${street}، ${project.name}` : project.name,
  };
};

export interface NewBuildingInput {
  kind: BuildingKind;
  developerId?: string;
  buildingLabel: string;
  place: string;
  city: City;
  area: string;
  status: BuildingStatus;
}

export interface SearchFilters {
  kind?: BuildingKind;
  city?: City;
  /** Only meaningful together with city. */
  area?: string;
  developerId?: string;
}

export const KIND_LABEL: Record<BuildingKind, string> = {
  compound: 'كمبوند',
  standalone: 'عمارة مستقلة',
};

/** The label and example for the unit-number field, by unit type. */
export function unitFieldFor(type: UnitType): { label: string; placeholder: string } {
  if (type === 'فيلا' || type === 'تاون هاوس') return { label: 'رقم الفيلا', placeholder: 'مثال: فيلا ١٢' };
  if (type === 'محل') return { label: 'رقم المحل', placeholder: 'مثال: محل ٣ · الدور الأرضي' };
  if (type === 'مكتب أو عيادة') return { label: 'رقم المكتب أو العيادة', placeholder: 'مثال: مكتب ٢ · الدور الأول' };
  if (type === 'روف') return { label: 'رقم الوحدة والدور', placeholder: 'مثال: الروف · الدور الخامس' };
  return { label: 'رقم الوحدة والدور', placeholder: 'مثال: شقة ٦ · الدور التالت' };
}

/** Which document proves each role. */
/** What each role is expected to show, in a few words, under its option. */
export const ROLE_HINT: Record<Role, string> = {
  مالك: 'معاك عقد أو إيصال تخصيص',
  'مشتري بالتقسيط': 'معاك عقد أو إيصال قسط',
  مستأجر: 'معاك عقد إيجار',
  'مؤجّر': 'مالك ومأجّر الوحدة',
  شريك: 'معاك عقد شراكة',
  وكيل: 'معاك توكيل',
};

export function proofLabelFor(role: Role): string {
  if (role === 'مستأجر') return 'ارفع صورة عقد الإيجار';
  if (role === 'وكيل') return 'ارفع صورة التوكيل';
  return 'ارفع صورة العقد أو إيصال قسط';
}

// ---------------------------------------------------------------- in-app chat

/** A building's own group, or the community of everyone approved in an area. */
export interface ChatRoom {
  id: string;
  kind: 'building' | 'area';
  /** Set for a building's own room. */
  buildingId?: string;
  title: string;
  subtitle: string;
  lastText?: string;
  lastAt?: number;
  /** Messages from others since the person last opened it, up to 100. */
  unread: number;
  /** No notifications from it. An area's community starts muted, a building's chat does not. */
  muted: boolean;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  /** Where the sender lives: their unit in a building room, their building in an area room. */
  senderTag: string;
  mine: boolean;
  canDelete: boolean;
  body: string;
  /** Ready to display. Undefined when the message has no image. */
  imageUrl?: string;
  /** A voice message, ready to play, and its length. */
  audioUrl?: string;
  audioSeconds?: number;
  deleted: boolean;
  createdAt: number;
  replyTo?: { id: string; senderName: string; text: string };
}

export interface NewChatMessage {
  body?: string;
  /** A local file picked on this device. */
  imageUri?: string;
  /** A recording made on this device. Sent on its own, without text or image. */
  audioUri?: string;
  audioSeconds?: number;
  replyToId?: string;
}
