import { mockApi } from './mockApi';
import { isSupabaseConfigured } from './supabase';
import { supabaseApi } from './supabaseApi';
import type {
  Building,
  JoinRequest,
  NewBuildingInput,
  NewRequestInput,
  SearchFilters,
} from './types';

export { ApiError } from './errors';
export type { ApiErrorCode } from './errors';

/**
 * The only door between screens and data. Two implementations exist:
 *   mockApi      keeps everything on the device (no server). Used when no Supabase keys are set.
 *   supabaseApi  talks to the real backend described in supabase/migrations.
 */
export interface JeeraApi {
  readonly mode: 'mock' | 'supabase';

  // ---- sign in
  /** Sends an SMS code to an E.164 phone number, e.g. "+201012345678". */
  requestOtp(phone: string): Promise<void>;
  verifyOtp(phone: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  getSessionPhone(): Promise<string | null>;
  /** Calls back whenever the signed-in phone changes. Returns an unsubscribe function. */
  onAuthChange(listener: (phone: string | null) => void): () => void;

  // ---- buildings
  searchBuildings(query: string, filters?: SearchFilters): Promise<Building[]>;
  getBuilding(id: string): Promise<Building | null>;
  addBuilding(input: NewBuildingInput): Promise<Building>;

  // ---- my requests
  submitRequest(input: NewRequestInput): Promise<JoinRequest>;
  getRequest(id: string): Promise<JoinRequest | null>;
  listMyRequests(): Promise<JoinRequest[]>;
  /** The WhatsApp invite link, only for an approved request. */
  getInviteLink(requestId: string): Promise<string | null>;

  // ---- reviewing (group admins and Jeera staff)
  isStaff(): Promise<boolean>;
  /** Pending join requests for a building the caller administers. */
  listPendingJoins(buildingId: string): Promise<JoinRequest[]>;
  /** Pending new-group requests. Staff only. */
  listPendingNewGroups(): Promise<JoinRequest[]>;
  decideRequest(requestId: string, approve: boolean, reason?: string): Promise<JoinRequest>;
  /** A short-lived link to view a request's proof image. */
  getProofUrl(request: JoinRequest): Promise<string | null>;
}

export const api: JeeraApi = isSupabaseConfigured ? supabaseApi : mockApi;
