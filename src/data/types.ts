export type BuildingKind = 'compound' | 'beit_watan' | 'standalone';
export type BuildingStatus = 'under_construction' | 'delivered';

/** A group always belongs to exactly one building, never to an area or a land plot. */
export interface Building {
  id: string;
  kind: BuildingKind;
  /** e.g. "عمارة ١٤٢" */
  buildingLabel: string;
  /** Project, compound or Beit Al Watan sector, e.g. "شمال بيت الوطن C" */
  place: string;
  /** Secondary line: district / developer */
  subtitle: string;
  area: Area;
  status: BuildingStatus;
  /** Free text: "Q4 2029" or "مارس ٢٠٢٦" */
  delivery?: string;
  /** Verified members in the building's WhatsApp group. 0 means no group yet. */
  members: number;
}

export const AREAS = ['القاهرة الجديدة', 'الشيخ زايد', '٦ أكتوبر', 'القاهرة'] as const;
export type Area = (typeof AREAS)[number];

export const UNIT_TYPES = ['شقة', 'روف', 'دوبلكس', 'محل'] as const;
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

export interface NewBuildingInput {
  kind: BuildingKind;
  buildingLabel: string;
  place: string;
  area: Area;
  status: BuildingStatus;
}

export interface SearchFilters {
  kind?: BuildingKind;
  area?: Area;
}

export const KIND_LABEL: Record<BuildingKind, string> = {
  compound: 'كمبوند',
  beit_watan: 'بيت الوطن',
  standalone: 'عمارة مستقلة',
};

/** Which document proves each role. */
export function proofLabelFor(role: Role): string {
  if (role === 'مستأجر') return 'ارفع صورة عقد الإيجار';
  if (role === 'وكيل') return 'ارفع صورة التوكيل';
  return 'ارفع صورة العقد أو إيصال قسط';
}
