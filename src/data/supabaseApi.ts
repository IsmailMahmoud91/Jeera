import type { PostgrestError } from '@supabase/supabase-js';

import { ApiError } from './errors';
import { parseInvite } from './invite';
import type { JeeraApi } from './api';
import { searchWords } from './normalize';
import { supabase } from './supabase';
import type { Building, City, JoinRequest, Role, SearchFilters, UnitType } from './types';

const PROOFS = 'proofs';
const BUILDING_COLS = 'id, kind, building_label, place, subtitle, city, area, status, delivery, members';
const REQUEST_COLS =
  'id, building_id, mode, unit_type, unit, role, proof_path, invite_link, status, reject_reason, created_at';

interface BuildingRow {
  id: string;
  kind: Building['kind'];
  building_label: string;
  place: string;
  subtitle: string;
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
  city: r.city as City,
  area: r.area,
  status: r.status,
  delivery: r.delivery ?? undefined,
  members: r.members,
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
function logSearch(query: string, filters: SearchFilters, results: number) {
  clearTimeout(searchLogTimer);
  const text = query.trim().slice(0, 80);
  if (text.length < 2) return;
  searchLogTimer = setTimeout(() => {
    db()
      .from('search_logs')
      .insert({ query: text, city: filters.city ?? null, area: filters.area ?? null, results })
      .then(
        () => undefined,
        () => undefined,
      );
  }, 2000);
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
      .limit(60);
    if (filters.kind) q = q.eq('kind', filters.kind);
    if (filters.city) q = q.eq('city', filters.city);
    if (filters.city && filters.area) q = q.eq('area', filters.area);
    for (const word of searchWords(query)) q = q.ilike('search_text', `%${escapeLike(word)}%`);
    const { data, error } = await q;
    if (error) fail(error);
    logSearch(query, filters, data.length);
    return (data as BuildingRow[]).map(toBuilding);
  },

  async getBuilding(id) {
    if (!isUuid(id)) return null;
    const { data, error } = await db().from('buildings').select(BUILDING_COLS).eq('id', id).maybeSingle();
    if (error) fail(error);
    return data ? toBuilding(data as BuildingRow) : null;
  },

  async addBuilding(input) {
    const { data, error } = await db()
      .from('buildings')
      .insert({
        kind: input.kind,
        building_label: input.buildingLabel,
        place: input.place,
        city: input.city,
        area: input.area,
        status: input.status,
      })
      .select(BUILDING_COLS)
      .single();
    if (error) fail(error);
    return toBuilding(data as BuildingRow);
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
};
