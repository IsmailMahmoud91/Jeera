import type { PostgrestError } from '@supabase/supabase-js';

import { ApiError } from './errors';
import { parseInvite } from './invite';
import type { JeeraApi } from './api';
import { rankProjects, searchWords, splitBuildingQuery } from './normalize';
import { supabase } from './supabase';
import { CITIES, CITY_AREAS } from './types';
import type { AreaSummary, Building, ChatMessage, ChatRoom, City, Developer, JoinRequest, Project, Role, SearchFilters, UnitType } from './types';

const PROOFS = 'proofs';
const CHAT = 'chat';
const BUILDING_COLS =
  'id, kind, building_label, place, subtitle, developer_id, project_id, city, area, status, delivery, members';
const REQUEST_COLS =
  'id, building_id, mode, unit_type, unit, role, proof_path, invite_link, status, reject_reason, created_at';

interface BuildingRow {
  id: string;
  kind: Building['kind'];
  building_label: string;
  place: string;
  subtitle: string;
  developer_id: string | null;
  project_id: string | null;
  city: string;
  area: string;
  status: Building['status'];
  delivery: string | null;
  members: number;
}

interface RequestRow {
  id: string;
  building_id: string;
  mode: JoinRequest['mode'];
  unit_type: string;
  unit: string;
  role: string;
  proof_path: string;
  invite_link: string | null;
  status: JoinRequest['status'];
  reject_reason: string | null;
  created_at: string;
}

const toBuilding = (r: BuildingRow): Building => ({
  id: r.id,
  kind: r.kind,
  buildingLabel: r.building_label,
  place: r.place,
  subtitle: r.subtitle,
  developerId: r.developer_id ?? undefined,
  projectId: r.project_id ?? undefined,
  city: r.city as City,
  area: r.area,
  status: r.status ?? undefined,
  delivery: r.delivery ?? undefined,
  members: r.members,
});

const PROJECT_COLS =
  'id, kind, name, name_ar, developer_id, status, city, area, needs_street, developers (name, name_ar)';

interface ProjectRow {
  id: string;
  kind: Project['kind'];
  name: string;
  name_ar: string;
  developer_id: string | null;
  status: Project['status'] | null;
  city: string;
  area: string;
  needs_street: boolean;
  developers: { name: string; name_ar: string } | null;
}

const toProject = (r: ProjectRow): Project => ({
  id: r.id,
  kind: r.kind,
  name: r.name,
  nameAr: r.name_ar,
  developer: r.developers ? r.developers.name_ar || r.developers.name : '',
  developerId: r.developer_id ?? undefined,
  status: r.status ?? undefined,
  city: r.city as City,
  area: r.area,
  needsStreet: r.needs_street,
});

const toRequest = (r: RequestRow): JoinRequest => ({
  id: r.id,
  buildingId: r.building_id,
  mode: r.mode,
  unitType: r.unit_type as UnitType,
  unit: r.unit,
  role: r.role as Role,
  proofUri: r.proof_path,
  inviteLink: r.invite_link ?? undefined,
  status: r.status,
  rejectReason: r.reject_reason ?? undefined,
  createdAt: Date.parse(r.created_at),
});

function db() {
  if (!supabase) throw new ApiError('unknown', 'Supabase is not configured');
  return supabase;
}

/** Postgres error codes the screens can explain; everything else becomes "unknown". */
function fail(error: PostgrestError | { message: string; code?: string }): never {
  const code = 'code' in error ? error.code : undefined;
  if (code === '23505') throw new ApiError('duplicate', error.message);
  if (code === '42501' || code === '28000') throw new ApiError('forbidden', error.message);
  throw new ApiError('unknown', error.message);
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
/** Supabase stores phones without the leading plus. */
const withPlus = (phone: string | undefined | null) => (phone ? (phone.startsWith('+') ? phone : `+${phone}`) : null);

async function currentUserId(): Promise<string> {
  const { data } = await db().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new ApiError('not_signed_in');
  return id;
}

let searchLogTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Records what was searched and how many buildings came back, so staff can see which
 * places are missing. Only the last search is kept once typing has stopped, and a
 * failure here never affects the search itself.
 */
// Filled by listDevelopers, so a logged search can name the developer it was narrowed to.
const developerNames = new Map<string, string>();

function logSearch(query: string, filters: SearchFilters, results: number) {
  clearTimeout(searchLogTimer);
  const text = query.trim().slice(0, 80);
  if (text.length < 2) return;
  searchLogTimer = setTimeout(() => {
    db()
      .from('search_logs')
      .insert({
        query: text,
        city: filters.city ?? null,
        area: filters.area ?? null,
        developer: developerNames.get(filters.developerId ?? '') ?? null,
        results,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  }, 2000);
}

interface RoomRow {
  id: string;
  kind: ChatRoom['kind'];
  building_id: string | null;
  title: string;
  subtitle: string;
  last_text: string | null;
  last_at: string | null;
}

interface MessageRow {
  id: string;
  sender_name: string;
  sender_tag: string;
  mine: boolean;
  can_delete: boolean;
  body: string | null;
  image_path: string | null;
  audio_path: string | null;
  audio_seconds: number | null;
  deleted: boolean;
  created_at: string;
  reply_id: string | null;
  reply_sender: string | null;
  reply_text: string | null;
}

// Chat images and recordings are private, so each needs a signed link. A link is reused until shortly
// before it expires; asking for a fresh one on every refresh would make images flicker.
const SIGNED_FOR_S = 3600;
const signedUrls = new Map<string, { url: string; expires: number }>();

async function signChatFiles(paths: string[]): Promise<void> {
  const now = Date.now();
  const missing = [...new Set(paths)].filter((p) => (signedUrls.get(p)?.expires ?? 0) < now);
  if (missing.length === 0) return;
  const { data } = await db().storage.from(CHAT).createSignedUrls(missing, SIGNED_FOR_S);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      signedUrls.set(item.path, { url: item.signedUrl, expires: now + (SIGNED_FOR_S - 300) * 1000 });
    }
  }
}

export const supabaseApi: JeeraApi = {
  mode: 'supabase',

  async requestOtp(phone) {
    const { error } = await db().auth.signInWithOtp({ phone });
    if (error) throw new ApiError('unknown', error.message);
  },

  async verifyOtp(phone, code) {
    const { error } = await db().auth.verifyOtp({ phone, token: code, type: 'sms' });
    if (error) throw new ApiError('invalid_code', error.message);
  },

  async signOut() {
    await db().auth.signOut();
  },

  async getSessionPhone() {
    const { data } = await db().auth.getSession();
    return withPlus(data.session?.user.phone);
  },

  onAuthChange(listener) {
    const { data } = db().auth.onAuthStateChange((_event, session) => listener(withPlus(session?.user.phone)));
    return () => data.subscription.unsubscribe();
  },

  async searchBuildings(query, filters = {}) {
    let q = db()
      .from('buildings')
      .select(BUILDING_COLS)
      .order('members', { ascending: false })
      .order('place')
      .order('building_label')
      .limit(200);
    if (filters.kind) q = q.eq('kind', filters.kind);
    if (filters.city) q = q.eq('city', filters.city);
    if (filters.city && filters.area) q = q.eq('area', filters.area);
    if (filters.developerId && isUuid(filters.developerId)) q = q.eq('developer_id', filters.developerId);
    for (const word of searchWords(query)) q = q.ilike('search_text', `%${escapeLike(word)}%`);
    const { data, error } = await q;
    if (error) fail(error);
    return (data as BuildingRow[]).map(toBuilding);
  },

  async suggestDeveloper(name) {
    const { data, error } = await db().rpc('suggest_developer', { p_name: name });
    if (error) fail(error);
    return data as string;
  },

  async getDirectory() {
    const [areas, developers] = await Promise.all([db().rpc('directory_areas'), db().rpc('directory_developers')]);
    if (areas.error) fail(areas.error);
    if (developers.error) fail(developers.error);
    const counts = new Map((areas.data as AreaSummary[]).map((a) => [`${a.city}/${a.area}`, a]));
    return {
      // Our own order, which starts with the areas people ask for most.
      areas: CITIES.flatMap((city) => CITY_AREAS[city].map((area) => counts.get(`${city}/${area}`))).filter(
        (a) => a !== undefined,
      ),
      developers: (
        developers.data as {
          id: string;
          name: string;
          name_ar: string;
          aliases: string;
          about: string;
          projects: number;
          buildings: number;
        }[]
      )
        .map((d) => ({
          id: d.id,
          name: d.name_ar || d.name,
          nameEn: d.name,
          also: d.aliases,
          about: d.about,
          projects: d.projects,
          buildings: d.buildings,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    };
  },

  noteSearch(query, filters, results) {
    logSearch(query, filters, results);
  },

  async searchProjects(query, filters = {}, limit = 40) {
    const { words, withoutNumber, number } = splitBuildingQuery(query);
    const run = async (wanted: string[]) => {
      let q = db().from('projects').select(PROJECT_COLS, { count: 'exact' }).order('name_ar').limit(Math.max(200, limit));
      if (filters.kind) q = q.eq('kind', filters.kind);
      if (filters.city) q = q.eq('city', filters.city);
      if (filters.city && filters.area) q = q.eq('area', filters.area);
      if (filters.developerId && isUuid(filters.developerId)) q = q.eq('developer_id', filters.developerId);
      for (const word of wanted) q = q.ilike('search_text', `%${escapeLike(word)}%`);
      const { data, error, count } = await q;
      if (error) fail(error);
      const found = (data as unknown as ProjectRow[]).map(toProject);
      return { projects: rankProjects(found, withoutNumber).slice(0, limit), total: count ?? found.length };
    };
    const page = await run(words);
    return !page.total && number && withoutNumber.length ? run(withoutNumber) : page;
  },

  async getProject(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await db().from('projects').select(PROJECT_COLS).eq('id', id).maybeSingle();
    if (error) fail(error);
    return data ? toProject(data as unknown as ProjectRow) : null;
  },

  async listProjectBuildings(projectId) {
    if (!isUuid(projectId)) return [];
    const { data, error } = await db()
      .from('buildings')
      .select(BUILDING_COLS)
      .eq('project_id', projectId)
      .order('members', { ascending: false })
      .order('building_label')
      .limit(60);
    if (error) fail(error);
    return (data as BuildingRow[]).map(toBuilding);
  },

  async openBuilding(input) {
    const { data, error } = await db().rpc('open_building', {
      p_project: input.projectId,
      p_structure: input.structure,
      p_number: input.number,
      p_street: input.street ?? '',
      p_status: input.status ?? null,
      p_developer: input.developerId && isUuid(input.developerId) ? input.developerId : null,
    });
    if (error) fail(error);
    return data as string;
  },

  async listDevelopers() {
    const { data, error } = await db().from('developers').select('id, name, name_ar, aliases, about').order('name_ar').limit(1000);
    if (error) fail(error);
    const developers = (data as { id: string; name: string; name_ar: string; aliases: string; about: string }[])
      .map((d): Developer => ({
        id: d.id,
        name: d.name_ar || d.name,
        nameEn: d.name,
        also: d.aliases,
        about: d.about,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    for (const d of developers) developerNames.set(d.id, d.nameEn);
    return developers;
  },

  async getBuilding(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await db().from('buildings').select(BUILDING_COLS).eq('id', id).maybeSingle();
    if (error) fail(error);
    return data ? toBuilding(data as BuildingRow) : null;
  },

  async addBuilding(input) {
    const { data, error } = await db().rpc('add_place_building', {
      p_kind: input.kind,
      p_name: input.place,
      p_city: input.city,
      p_area: input.area,
      p_number: input.buildingLabel.replace(/^عمارة /, ''),
      p_status: input.status,
      p_developer: input.developerId && isUuid(input.developerId) ? input.developerId : null,
    });
    if (error) fail(error);
    const building = await this.getBuilding(data as string);
    if (!building) throw new ApiError('unknown');
    return building;
  },

  async submitRequest(input) {
    const userId = await currentUserId();

    // 1. Upload the proof into the caller's own folder of the private bucket.
    const file = await fetch(input.proofUri);
    const bytes = await file.arrayBuffer();
    const contentType = file.headers.get('content-type') || 'image/jpeg';
    const ext = contentType.includes('png') ? 'png' : 'jpg';
    const proofPath = `${userId}/${Date.now()}.${ext}`;
    const upload = await db().storage.from(PROOFS).upload(proofPath, bytes, { contentType });
    if (upload.error) throw new ApiError('unknown', upload.error.message);

    // 2. Create the request. If that fails, do not leave the image behind.
    const { data, error } = await db()
      .from('join_requests')
      .insert({
        building_id: input.buildingId,
        mode: input.mode,
        unit_type: input.unitType,
        unit: input.unit,
        role: input.role,
        proof_path: proofPath,
        invite_link: input.mode === 'create' && input.inviteLink ? parseInvite(input.inviteLink) : null,
      })
      .select(REQUEST_COLS)
      .single();
    if (error) {
      await db().storage.from(PROOFS).remove([proofPath]);
      fail(error);
    }
    return toRequest(data as RequestRow);
  },

  async getRequest(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await db().from('join_requests').select(REQUEST_COLS).eq('id', id).maybeSingle();
    if (error) fail(error);
    return data ? toRequest(data as RequestRow) : null;
  },

  async listMyRequests() {
    const userId = await currentUserId();
    const { data, error } = await db()
      .from('join_requests')
      .select(REQUEST_COLS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) fail(error);
    return (data as RequestRow[]).map(toRequest);
  },

  async getInviteLink(requestId) {
    if (!isUuid(requestId)) return null;
    const { data, error } = await db().rpc('get_invite_link', { p_request: requestId });
    if (error) fail(error);
    return (data as string | null) ?? null;
  },

  async isStaff() {
    const { data: session } = await db().auth.getSession();
    const userId = session.session?.user.id;
    if (!userId) return false;
    const { data } = await db().from('profiles').select('is_staff').eq('id', userId).maybeSingle();
    return Boolean((data as { is_staff: boolean } | null)?.is_staff);
  },

  async listPendingJoins(buildingId) {
    if (!isUuid(buildingId)) return [];
    const { data, error } = await db()
      .from('join_requests')
      .select(REQUEST_COLS)
      .eq('building_id', buildingId)
      .eq('mode', 'join')
      .eq('status', 'pending')
      .order('created_at');
    if (error) fail(error);
    return (data as RequestRow[]).map(toRequest);
  },

  async listPendingNewGroups() {
    const { data, error } = await db()
      .from('join_requests')
      .select(REQUEST_COLS)
      .eq('mode', 'create')
      .eq('status', 'pending')
      .order('created_at');
    if (error) fail(error);
    return (data as RequestRow[]).map(toRequest);
  },

  async decideRequest(requestId, approve, reason) {
    const { data, error } = await db().rpc('decide_request', {
      p_request: requestId,
      p_approve: approve,
      p_reason: reason ?? null,
    });
    if (error) fail(error);
    const decided = toRequest(data as RequestRow);
    // The promise to users: the proof is deleted once it has been reviewed.
    await db().storage.from(PROOFS).remove([decided.proofUri]);
    return decided;
  },

  async getProofUrl(request) {
    const { data, error } = await db().storage.from(PROOFS).createSignedUrl(request.proofUri, 300);
    if (error) return null;
    return data.signedUrl;
  },

  async getGroupInviteLink(buildingId) {
    if (!isUuid(buildingId)) return null;
    const { data, error } = await db().from('groups').select('invite_link').eq('building_id', buildingId).maybeSingle();
    if (error) fail(error);
    return (data as { invite_link: string | null } | null)?.invite_link ?? null;
  },

  async setGroupInviteLink(buildingId, link) {
    const { error } = await db().rpc('set_group_invite_link', {
      p_building: buildingId,
      p_link: link ? parseInvite(link) : null,
    });
    if (error) fail(error);
  },

  async getDisplayName() {
    const { data, error } = await db().rpc('get_display_name');
    if (error) fail(error);
    return (data as string | null) ?? null;
  },

  async setDisplayName(name) {
    const { data, error } = await db().rpc('set_display_name', { p_name: name });
    if (error) fail(error);
    return data as string;
  },

  async listChatRooms() {
    const { data, error } = await db().rpc('my_chat_rooms');
    if (error) fail(error);
    return (data as RoomRow[]).map((r) => ({
      id: r.id,
      kind: r.kind,
      buildingId: r.building_id ?? undefined,
      title: r.title,
      subtitle: r.subtitle,
      lastText: r.last_text ?? undefined,
      lastAt: r.last_at ? Date.parse(r.last_at) : undefined,
    }));
  },

  async getChatMessages(roomId, before) {
    if (!isUuid(roomId)) return [];
    const { data, error } = await db().rpc('get_chat_messages', {
      p_room: roomId,
      p_before: before ? new Date(before).toISOString() : null,
    });
    if (error) fail(error);
    const rows = data as MessageRow[];
    await signChatFiles(rows.flatMap((r) => [r.image_path, r.audio_path].filter((p) => p !== null))).catch(
      () => undefined,
    );
    return rows.map(
      (r): ChatMessage => ({
        id: r.id,
        senderName: r.sender_name,
        senderTag: r.sender_tag,
        mine: r.mine,
        canDelete: r.can_delete,
        body: r.body ?? '',
        imageUrl: r.image_path ? signedUrls.get(r.image_path)?.url : undefined,
        audioUrl: r.audio_path ? signedUrls.get(r.audio_path)?.url : undefined,
        audioSeconds: r.audio_seconds ?? undefined,
        deleted: r.deleted,
        createdAt: Date.parse(r.created_at),
        replyTo:
          r.reply_id && r.reply_sender
            ? { id: r.reply_id, senderName: r.reply_sender, text: r.reply_text ?? '' }
            : undefined,
      }),
    );
  },

  async sendChatMessage(roomId, message) {
    const userId = await currentUserId();
    // Stores a local file in the caller's own folder of the room and returns its path.
    const store = async (uri: string, fallbackType: string, extFor: (type: string) => string) => {
      const file = await fetch(uri);
      const bytes = await file.arrayBuffer();
      const contentType = (file.headers.get('content-type') || fallbackType).split(';')[0];
      const path = `${roomId}/${userId}/${Date.now()}.${extFor(contentType)}`;
      const upload = await db().storage.from(CHAT).upload(path, bytes, { contentType });
      if (upload.error) throw new ApiError('unknown', upload.error.message);
      return path;
    };

    const isVoice = Boolean(message.audioUri);
    const audioPath = message.audioUri
      ? await store(message.audioUri, 'audio/mp4', (type) => (type.includes('webm') ? 'webm' : 'm4a'))
      : null;
    const imagePath =
      !isVoice && message.imageUri
        ? await store(message.imageUri, 'image/jpeg', (type) => (type.includes('png') ? 'png' : 'jpg'))
        : null;

    const { error } = await db()
      .from('chat_messages')
      .insert({
        room_id: roomId,
        body: isVoice ? null : message.body?.trim() || null,
        image_path: imagePath,
        audio_path: audioPath,
        audio_seconds: isVoice ? Math.min(300, Math.max(1, Math.round(message.audioSeconds ?? 1))) : null,
        reply_to: message.replyToId ?? null,
      });
    if (error) {
      // Do not leave a file behind that no message points to.
      const orphans = [imagePath, audioPath].filter((p) => p !== null);
      if (orphans.length) await db().storage.from(CHAT).remove(orphans);
      fail(error);
    }
  },

  async deleteChatMessage(messageId) {
    const { data, error } = await db().rpc('delete_chat_message', { p_message: messageId });
    if (error) fail(error);
    const filePath = data as string | null;
    if (filePath) await db().storage.from(CHAT).remove([filePath]);
  },
};
