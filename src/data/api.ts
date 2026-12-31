import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEMO_INVITE_LINK, SEED_BUILDINGS } from './seed';
import type {
  Building,
  JoinRequest,
  NewBuildingInput,
  NewRequestInput,
  SearchFilters,
} from './types';

/**
 * The only door between screens and data. Today it is a local mock that keeps
 * everything on the device; replacing the body of these functions with HTTP calls
 * is all the backend integration needs. Screens must not import seed data directly.
 */
export interface JeeraApi {
  searchBuildings(query: string, filters?: SearchFilters): Promise<Building[]>;
  getBuilding(id: string): Promise<Building | null>;
  addBuilding(input: NewBuildingInput): Promise<Building>;
  submitRequest(input: NewRequestInput): Promise<JoinRequest>;
  getRequest(id: string): Promise<JoinRequest | null>;
  listMyRequests(): Promise<JoinRequest[]>;
  /** The WhatsApp invite link, only for an approved request. */
  getInviteLink(requestId: string): Promise<string | null>;
}

const K_REQUESTS = 'jeera.requests.v1';
const K_BUILDINGS = 'jeera.buildings.added.v1';
/** Demo only: a pending request approves itself after this long. */
const DEMO_APPROVE_AFTER_MS = 4000;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode on web). The session still works in memory.
  }
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();

async function allBuildings(): Promise<Building[]> {
  const added = await readJson<Building[]>(K_BUILDINGS, []);
  return [...added, ...SEED_BUILDINGS];
}

function settle(req: JoinRequest): JoinRequest {
  if (req.status === 'pending' && Date.now() - req.createdAt >= DEMO_APPROVE_AFTER_MS) {
    return { ...req, status: 'approved' };
  }
  return req;
}

export const api: JeeraApi = {
  async searchBuildings(query, filters = {}) {
    const q = normalize(query);
    const words = q.split(/\s+/).filter(Boolean);
    return (await allBuildings()).filter((b) => {
      if (filters.kind && b.kind !== filters.kind) return false;
      if (filters.area && b.area !== filters.area) return false;
      if (words.length === 0) return true;
      const hay = normalize(`${b.buildingLabel} ${b.place} ${b.subtitle}`);
      return words.every((w) => hay.includes(w));
    });
  },

  async getBuilding(id) {
    return (await allBuildings()).find((b) => b.id === id) ?? null;
  },

  async addBuilding(input) {
    const building: Building = {
      id: `user-${Date.now()}`,
      kind: input.kind,
      buildingLabel: input.buildingLabel,
      place: input.place,
      subtitle: input.area,
      area: input.area,
      status: input.status,
      members: 0,
    };
    const added = await readJson<Building[]>(K_BUILDINGS, []);
    await writeJson(K_BUILDINGS, [building, ...added]);
    return building;
  },

  async submitRequest(input) {
    const request: JoinRequest = {
      ...input,
      id: `req-${Date.now()}`,
      status: 'pending',
      createdAt: Date.now(),
    };
    const all = await readJson<JoinRequest[]>(K_REQUESTS, []);
    await writeJson(K_REQUESTS, [request, ...all]);
    return request;
  },

  async getRequest(id) {
    const all = await readJson<JoinRequest[]>(K_REQUESTS, []);
    const found = all.find((r) => r.id === id);
    if (!found) return null;
    const settled = settle(found);
    if (settled !== found) {
      await writeJson(K_REQUESTS, all.map((r) => (r.id === id ? settled : r)));
    }
    return settled;
  },

  async listMyRequests() {
    const all = await readJson<JoinRequest[]>(K_REQUESTS, []);
    const settled = all.map(settle);
    if (settled.some((r, i) => r !== all[i])) await writeJson(K_REQUESTS, settled);
    return settled;
  },

  async getInviteLink(requestId) {
    const req = await api.getRequest(requestId);
    if (!req || req.status !== 'approved') return null;
    return req.inviteLink || DEMO_INVITE_LINK;
  },
};
