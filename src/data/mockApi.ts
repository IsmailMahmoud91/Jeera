import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiError } from './errors';
import type { JeeraApi } from './api';
import { buildingKey, normalize, rankProjects, searchWords, splitBuildingQuery } from './normalize';
import { SEED_BUILDINGS, SEED_DEVELOPERS, SEED_PROJECTS } from './seed';
import { CITIES, CITY_AREAS, OTHER_AREA, toBuildingNames } from './types';
import type { Building, ChatMessage, ChatRoom, JoinRequest, Project } from './types';

/**
 * Demo backend: everything stays on this device and there are no other users.
 * Any 6-digit code signs in, and a pending request approves itself after a few seconds.
 */

const K_REQUESTS = 'jeera.requests.v1';
const K_BUILDINGS = 'jeera.buildings.added.v1';
const K_PHONE = 'jeera.mock.phone.v1';
const K_NAME = 'jeera.mock.name.v1';
const K_CHAT = 'jeera.mock.chat.v1';
const K_ROOMS = 'jeera.mock.rooms.v1';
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
  // A new group exists at once; a join request waits for the (pretend) admin.
  const wait = req.mode === 'create' ? 0 : DEMO_APPROVE_AFTER_MS;
  if (req.status === 'pending' && Date.now() - req.createdAt >= wait) {
    return { ...req, status: 'approved' };
  }
  return req;
}

interface StoredMessage {
  id: string;
  senderName: string;
  senderTag: string;
  mine: boolean;
  body: string;
  imageUri?: string;
  audioUri?: string;
  audioSeconds?: number;
  replyToId?: string;
  deleted: boolean;
  createdAt: number;
}

// The demo has no other people, so each room opens with a few lines from pretend neighbours.
const HOUR = 3_600_000;
const welcome = (roomId: string): StoredMessage[] => {
  const area = roomId.startsWith('a:');
  const from = (name: string, tag: string, body: string, hoursAgo: number, n: number): StoredMessage => ({
    id: `seed-${roomId}-${n}`,
    senderName: name,
    senderTag: tag,
    mine: false,
    body,
    deleted: false,
    createdAt: SEED_TIME - hoursAgo * HOUR,
  });
  return area
    ? [
        from('م. كريم', 'عمارة ٣٧ · الحي الخامس B', 'حد يعرف ميعاد توصيل الغاز للمنطقة؟', 2, 2),
        from('أ. منى', 'عمارة ١٤٢ · شمال بيت الوطن C', 'أهلاً بكل الجيران. المجموعة دي لكل سكان المنطقة.', 5, 1),
      ]
    : [
        from('أ. سارة', 'شقة ٤', 'تمام، أنا معاكم. نتفق على يوم الجمعة؟', 1, 2),
        from('م. أحمد', 'شقة ٩', 'يا جماعة محتاجين نتفق على شركة صيانة للأسانسير.', 3, 1),
      ];
};
const SEED_TIME = Date.now();

/** One line standing for a message, as the real backend writes it. */
const preview = (m: StoredMessage) =>
  m.deleted ? 'رسالة اتمسحت' : m.audioUri ? 'رسالة صوتية' : m.body || 'صورة';

type RoomState = Record<string, { readAt?: number; muted?: boolean }>;
const setRoomState = async (roomId: string, change: RoomState[string]) => {
  const all = await readJson<RoomState>(K_ROOMS, {});
  await writeJson(K_ROOMS, { ...all, [roomId]: { ...all[roomId], ...change } });
};

/** Newest first: what this device sent, then the pretend neighbours' lines. */
const roomMessages = (roomId: string, stored: Record<string, StoredMessage[]>): StoredMessage[] =>
  [...(stored[roomId] ?? []), ...welcome(roomId)].sort((x, y) => y.createdAt - x.createdAt);

const projectHay = (p?: Project) =>
  p ? `${p.name} ${p.nameAr} ${p.name.replace(/ /g, '')} ${p.nameAr.replace(/ /g, '')}` : '';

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
      if (filters.developerId && b.developerId !== filters.developerId) return false;
      if (words.length === 0) return true;
      const developer = SEED_DEVELOPERS.find((d) => d.id === b.developerId);
      const hay = normalize(
        `${b.buildingLabel} ${b.place} ${b.area} ${b.city} ${b.subtitle} ${developer?.nameEn ?? ''} ${developer?.also ?? ''} ${projectHay(SEED_PROJECTS.find((p) => p.id === b.projectId))}`,
      );
      return words.every((w) => hay.includes(w));
    });
  },

  async suggestDeveloper(name) {
    const clean = name.trim().replace(/\s+/g, ' ');
    const known = SEED_DEVELOPERS.find((d) => [d.name, d.nameEn].some((n) => normalize(n) === normalize(clean)));
    if (known) return known.id;
    const id = `dev-added-${Date.now()}`;
    SEED_DEVELOPERS.push({ id, name: clean, nameEn: clean });
    return id;
  },

  async getDirectory() {
    const buildings = await allBuildings();
    return {
      areas: CITIES.flatMap((city) =>
        CITY_AREAS[city].map((area) => {
          const inside = (x: { city: string; area: string }) => x.city === city && x.area === area;
          const projects = SEED_PROJECTS.filter(inside);
          return {
            city,
            area,
            compounds: projects.filter((p) => p.kind === 'compound').length,
            districts: projects.filter((p) => p.kind === 'standalone').length,
            buildings: buildings.filter(inside).length,
          };
        }),
      ),
      developers: SEED_DEVELOPERS.map((d) => ({
        ...d,
        projects: SEED_PROJECTS.filter((p) => p.developerId === d.id).length,
        buildings: buildings.filter((b) => b.developerId === d.id).length,
      })),
    };
  },

  noteSearch() {
    // Nobody reads search notes in demo mode.
  },

  async searchProjects(query, filters = {}, limit = 40) {
    const { words, withoutNumber, number } = splitBuildingQuery(query);
    const run = (wanted: string[]) =>
      SEED_PROJECTS.filter((p) => {
        if (filters.kind && p.kind !== filters.kind) return false;
        if (filters.city && p.city !== filters.city) return false;
        if (filters.city && filters.area && p.area !== filters.area) return false;
        if (filters.developerId && p.developerId !== filters.developerId) return false;
        const company = SEED_DEVELOPERS.find((d) => d.id === p.developerId);
        const english = `${company?.nameEn ?? ''} ${company?.also ?? ''}`;
        const hay = normalize(`${projectHay(p)} ${p.area} ${p.city} ${p.developer} ${english}`);
        return wanted.every((w) => hay.includes(w));
      });
    let found = run(words);
    if (!found.length && number && withoutNumber.length) found = run(withoutNumber);
    return { projects: rankProjects(found, withoutNumber).slice(0, limit), total: found.length };
  },

  async getProject(id) {
    return SEED_PROJECTS.find((p) => p.id === id) ?? null;
  },

  async listProjectBuildings(projectId) {
    return (await allBuildings()).filter((b) => b.projectId === projectId);
  },

  async openBuilding(input) {
    const project = SEED_PROJECTS.find((p) => p.id === input.projectId);
    const names = project && toBuildingNames(project, input);
    if (!project || !names) throw new ApiError('unknown');
    const same = (await allBuildings()).find(
      (b) =>
        b.city === project.city &&
        buildingKey(b.buildingLabel) === buildingKey(names.label) &&
        normalize(b.place) === normalize(names.place),
    );
    if (same) return same.id;
    const builder = SEED_DEVELOPERS.find((d) => d.id === (project.developerId ?? input.developerId));
    const building: Building = {
      id: `user-${Date.now()}`,
      kind: project.kind,
      buildingLabel: names.label,
      place: names.place,
      subtitle: builder?.name ?? '',
      developerId: builder?.id,
      projectId: project.id,
      city: project.city,
      area: project.area,
      status: input.status ?? (project.status === 'under_construction' || project.status === 'delivered' ? project.status : undefined),
      members: 0,
    };
    await writeJson(K_BUILDINGS, [building, ...(await readJson<Building[]>(K_BUILDINGS, []))]);
    return building.id;
  },

  async listDevelopers() {
    return SEED_DEVELOPERS;
  },

  async getBuilding(id) {
    return (await allBuildings()).find((b) => b.id === id) ?? null;
  },

  async addBuilding(input) {
    const known = SEED_PROJECTS.find(
      (p) =>
        p.city === input.city && !p.needsStreet && [p.name, p.nameAr].some((n) => buildingKey(n) === buildingKey(input.place)),
    );
    if (known) {
      const number = input.buildingLabel.replace(/^عمارة /, '');
      const id = await this.openBuilding({ ...input, projectId: known.id, structure: 'عمارة', number });
      return (await this.getBuilding(id)) as Building;
    }
    const same = (await allBuildings()).find(
      (b) =>
        b.city === input.city &&
        buildingKey(b.buildingLabel) === buildingKey(input.buildingLabel) &&
        buildingKey(b.place) === buildingKey(input.place),
    );
    if (same) return same;
    const building: Building = {
      id: `user-${Date.now()}`,
      kind: input.kind,
      buildingLabel: input.buildingLabel,
      place: input.place,
      subtitle: SEED_DEVELOPERS.find((d) => d.id === input.developerId)?.name ?? '',
      developerId: input.developerId,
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

  getDisplayName() {
    return readJson<string | null>(K_NAME, null);
  },

  async setDisplayName(name) {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 2 || clean.length > 40) throw new ApiError('unknown', 'name must be 2 to 40 characters');
    await writeJson(K_NAME, clean);
    return clean;
  },

  async listChatRooms() {
    const approved = (await mockApi.listMyRequests()).filter((r) => r.status === 'approved');
    const buildings = await allBuildings();
    const stored = await readJson<Record<string, StoredMessage[]>>(K_CHAT, {});
    const state = await readJson<RoomState>(K_ROOMS, {});
    const rooms: ChatRoom[] = [];
    for (const request of approved) {
      const b = buildings.find((x) => x.id === request.buildingId);
      if (!b) continue;
      const own: Omit<ChatRoom, 'unread' | 'muted'> = {
        id: `b:${b.id}`,
        kind: 'building',
        buildingId: b.id,
        title: `${b.buildingLabel} · ${b.place}`,
        subtitle: `${b.area} · ${b.city}`,
      };
      const area: typeof own = { id: `a:${b.city}:${b.area}`, kind: 'area', title: `جيران ${b.area === OTHER_AREA ? b.city : b.area}`, subtitle: b.city };
      for (const room of [own, area]) {
        if (rooms.some((r) => r.id === room.id)) continue;
        const messages = roomMessages(room.id, stored).filter((m) => !m.deleted);
        const last = messages.at(0);
        const { readAt = 0, muted = room.kind === 'area' } = state[room.id] ?? {};
        rooms.push({
          ...room,
          unread: messages.filter((m) => !m.mine && m.createdAt > readAt).length,
          muted,
          lastText: last ? preview(last) : undefined,
          lastAt: last?.createdAt,
        });
      }
    }
    // Building rooms first, then communities, as the real backend orders them.
    return rooms.sort((x, y) => Number(x.kind === 'area') - Number(y.kind === 'area'));
  },

  async markRoomRead(roomId) {
    await setRoomState(roomId, { readAt: Date.now() });
  },

  async setRoomMuted(roomId, muted) {
    await setRoomState(roomId, { muted });
  },

  async savePushToken() {
    // No server to send from in demo mode.
  },

  async dropPushToken() {
    // Nothing was saved.
  },

  async getChatMessages(roomId, before) {
    const stored = await readJson<Record<string, StoredMessage[]>>(K_CHAT, {});
    const all = roomMessages(roomId, stored);
    const name = (await readJson<string | null>(K_NAME, null)) ?? 'أنا';
    return all
      .filter((m) => before === undefined || m.createdAt < before)
      .slice(0, 60)
      .map((m): ChatMessage => {
        const quoted = m.replyToId ? all.find((x) => x.id === m.replyToId) : undefined;
        return {
          id: m.id,
          senderName: m.mine ? name : m.senderName,
          senderTag: m.senderTag,
          mine: m.mine,
          canDelete: m.mine && !m.deleted,
          body: m.deleted ? '' : m.body,
          imageUrl: m.deleted ? undefined : m.imageUri,
          audioUrl: m.deleted ? undefined : m.audioUri,
          audioSeconds: m.deleted ? undefined : m.audioSeconds,
          deleted: m.deleted,
          createdAt: m.createdAt,
          replyTo: quoted
            ? {
                id: quoted.id,
                senderName: quoted.mine ? name : quoted.senderName,
                text: preview(quoted),
              }
            : undefined,
        };
      });
  },

  async sendChatMessage(roomId, message) {
    const body = message.body?.trim() ?? '';
    if (!body && !message.imageUri && !message.audioUri) throw new ApiError('unknown', 'empty message');
    const stored = await readJson<Record<string, StoredMessage[]>>(K_CHAT, {});
    const mine: StoredMessage = {
      id: `msg-${Date.now()}`,
      senderName: '',
      senderTag: '',
      mine: true,
      body: message.audioUri ? '' : body,
      imageUri: message.audioUri ? undefined : message.imageUri,
      audioUri: message.audioUri,
      audioSeconds: message.audioUri ? Math.max(1, Math.round(message.audioSeconds ?? 1)) : undefined,
      replyToId: message.replyToId,
      deleted: false,
      createdAt: Date.now(),
    };
    await writeJson(K_CHAT, { ...stored, [roomId]: [mine, ...(stored[roomId] ?? [])] });
  },

  async deleteChatMessage(messageId) {
    const stored = await readJson<Record<string, StoredMessage[]>>(K_CHAT, {});
    const next = Object.fromEntries(
      Object.entries(stored).map(([room, list]) => [
        room,
        list.map((m) => (m.id === messageId && m.mine ? { ...m, deleted: true } : m)),
      ]),
    );
    await writeJson(K_CHAT, next);
  },
};
