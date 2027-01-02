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
  /** City, then the area inside it. An area name can repeat across cities (e.g. بيت الوطن). */
  city: City;
  area: string;
  status: BuildingStatus;
  /** Free text: "Q4 2029" or "مارس ٢٠٢٦" */
  delivery?: string;
  /** Verified members in the building's WhatsApp group. 0 means no group yet. */
  members: number;
}

export const CITIES = ['القاهرة الجديدة', 'الشيخ زايد', '٦ أكتوبر', 'القاهرة'] as const;
export type City = (typeof CITIES)[number];

export const OTHER_AREA = 'مناطق أخرى';

/**
 * Areas inside each city. Keep in sync with the public.areas rows in supabase/migrations.
 * A starting list: extend it as the real building data is imported.
 */
export const CITY_AREAS: Record<City, readonly string[]> = {
  'القاهرة الجديدة': ['بيت الوطن', 'التجمع الأول', 'التجمع الخامس', 'التجمع السادس', OTHER_AREA],
  'الشيخ زايد': ['بيت الوطن', 'زايد الجديدة', 'أحياء الشيخ زايد', OTHER_AREA],
  '٦ أكتوبر': ['بيت الوطن', 'طريق الواحات', 'حدائق أكتوبر', 'أكتوبر الجديدة', OTHER_AREA],
  'القاهرة': ['مدينة المستقبل', 'الشروق', 'هليوبوليس الجديدة', 'مصر الجديدة', OTHER_AREA],
};

/** "بيت الوطن · القاهرة الجديدة" */
export const locationLine = (b: { city: City; area: string }) => `${b.area} · ${b.city}`;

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
  /** Only for mode "create": the WhatsApp invite link the admin pasted */
  inviteLink?: string;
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
  inviteLink?: string;
}

/** A real-estate developer. Keep in sync with public.developers in supabase/migrations. */
export interface Developer {
  id: string;
  /** The name people see: Arabic when we have it. */
  name: string;
  /** As the company writes it, e.g. "Palm Hills". */
  nameEn: string;
}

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
