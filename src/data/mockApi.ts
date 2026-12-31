import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError } from './errors';
import type { JeeraApi } from './api';
import { normalize, searchWords } from './normalize';
import { DEMO_INVITE_LINK, SEED_BUILDINGS } from './seed';
import type { Building, JoinRequest } from './types';

/**
 * Demo backend: everything stays on this device and there are no other users.
 * Any 6-digit code signs in, and a pending request approves itself after a few seconds.
 */

const K_REQUESTS = 'jeera.requests.v1';
const K_BUILDINGS = 'jeera.buildings.added.v1';
const K_PHONE = 'jeera.mock.phone.v1';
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

const listeners = new Set<(phone: string | null) => void>();
const emit = (phone: string | null) => listeners.forEach((l) => l(phone));

export const mockApi: JeeraApi = {
  mode: 'mock',

  async requestOtp() {
    // No SMS in demo mode.
  },

  async verifyOtp(phone, code) {
    if (!/^\d{6}$/.test(code)) throw new ApiError('invalid_code');
    await writeJson(K_PHONE, phone);
    emit(phone);
  },

  async signOut() {
    await AsyncStorage.removeItem(K_PHONE).catch(() => undefined);
    emit(null);
  },

  getSessionPhone() {
    return readJson<string | null>(K_PHONE, null);
  },

  onAuthChange(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async searchBuildings(query, filters = {}) {
    const words = searchWords(query);
    return (await allBuildings()).filter((b) => {
      if (filters.kind && b.kind !== filters.kind) return false;
      if (filters.city && b.city !== filters.city) return false;
      if (filters.city && filters.area && b.area !== filters.area) return false;
      if (words.length === 0) return true;
      const hay = normalize(`${b.buildingLabel} ${b.place} ${b.area} ${b.city} ${b.subtitle}`);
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
      subtitle: '',
      city: input.city,
      area: input.area,
      status: input.status,
      members: 0,
    };
    const added = await readJson<Building[]>(K_BUILDINGS, []);
    await writeJson(K_BUILDINGS, [building, ...added]);
    return building;
  },

  async submitRequest(input) {
    const all = await readJson<JoinRequest[]>(K_REQUESTS, []);
    if (all.some((r) => r.buildingId === input.buildingId && r.status !== 'rejected')) {
      throw new ApiError('duplicate');
    }
    const request: JoinRequest = {
      ...input,
      id: `req-${Date.now()}`,
      status: 'pending',
      createdAt: Date.now(),
    };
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
    const req = await mockApi.getRequest(requestId);
    if (!req || req.status !== 'approved') return null;
    return req.inviteLink || DEMO_INVITE_LINK;
  },

  async isStaff() {
    return false;
  },

  // Demo mode has a single user, so nobody else ever sends a request to review.
  async listPendingJoins() {
    return [];
  },

  async listPendingNewGroups() {
    return [];
  },

  async decideRequest() {
    throw new ApiError('forbidden');
  },

  async getProofUrl(request) {
    return request.proofUri;
  },
};
