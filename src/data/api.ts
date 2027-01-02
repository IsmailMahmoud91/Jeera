import { mockApi } from './mockApi';
import { isSupabaseConfigured } from './supabase';
import { supabaseApi } from './supabaseApi';
import type {
  Building,
  ChatMessage,
  ChatRoom,
  Developer,
  Directory,
  OpenBuildingInput,
  Project,
  ProjectPage,
  JoinRequest,
  NewChatMessage,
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
  /** Every developer people can search or filter by, in name order. */
  listDevelopers(): Promise<Developer[]>;
  /** Compounds and districts. A building number in the query is ignored when no project carries it. */
  searchProjects(query: string, filters?: SearchFilters, limit?: number): Promise<ProjectPage>;
  /** Adds a company that is missing from the list, or finds it under this name. Returns its id. */
  suggestDeveloper(name: string): Promise<string>;
  /** Every area and developer, with counts. */
  getDirectory(): Promise<Directory>;
  /** Notes what was searched and how much came back, so missing places can be added. */
  noteSearch(query: string, filters: SearchFilters, results: number): void;
  getProject(id: string): Promise<Project | null>;
  /** Buildings people already opened inside a project. */
  listProjectBuildings(projectId: string): Promise<Building[]>;
  /** The building with this number in the project, made on the spot if nobody asked for it before. */
  openBuilding(input: OpenBuildingInput): Promise<string>;
  getBuilding(id: string): Promise<Building | null>;
  addBuilding(input: NewBuildingInput): Promise<Building>;

  // ---- my requests
  submitRequest(input: NewRequestInput): Promise<JoinRequest>;
  getRequest(id: string): Promise<JoinRequest | null>;
  listMyRequests(): Promise<JoinRequest[]>;
  /** The WhatsApp invite link, only for an approved request. Null when the group has none. */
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
  /** The optional WhatsApp link of a group the caller administers. Null when there is none. */
  getGroupInviteLink(buildingId: string): Promise<string | null>;
  /** Sets the WhatsApp link, or clears it with null. Group admin only. */
  setGroupInviteLink(buildingId: string, link: string | null): Promise<void>;

  // ---- chat inside the app
  /** The name neighbours see next to the caller's messages. Null until they choose one. */
  getDisplayName(): Promise<string | null>;
  setDisplayName(name: string): Promise<string>;
  /** Rooms of every building the caller was approved in, and of those buildings' areas. */
  listChatRooms(): Promise<ChatRoom[]>;
  /** Newest first. Pass the oldest loaded message's time to get the page before it. */
  getChatMessages(roomId: string, before?: number): Promise<ChatMessage[]>;
  sendChatMessage(roomId: string, message: NewChatMessage): Promise<void>;
  deleteChatMessage(messageId: string): Promise<void>;
}

export const api: JeeraApi = isSupabaseConfigured ? supabaseApi : mockApi;
