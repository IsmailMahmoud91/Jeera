import { useSyncExternalStore } from 'react';

import type { Role, UnitType } from '@/data/types';

/**
 * Two small in-memory stores that let a person leave for WhatsApp in the middle of
 * creating a group and come back without losing anything.
 *
 * - The draft remembers which building they were creating a group for and what they
 *   had filled in, so a share from WhatsApp can return them to the same form.
 * - The pending invite holds a WhatsApp link that arrived through the share menu
 *   until the create form picks it up.
 *
 * Both live only while the app stays in memory. If the system closed the app in
 * between, the link is still shown on the search screen and is used by the next
 * create form that opens.
 */
export type CreateDraft = {
  buildingId: string;
  unitType: UnitType;
  unit: string;
  role: Role;
  proofUri: string | null;
  inviteLink: string;
  /** Which step of the request the person had reached. */
  step: number;
};

let draft: CreateDraft | null = null;

export const getCreateDraft = () => draft;
export const saveCreateDraft = (next: CreateDraft) => {
  draft = next;
};
export const clearCreateDraft = () => {
  draft = null;
};

let pendingInvite: string | null = null;
const listeners = new Set<() => void>();

export function setPendingInvite(link: string | null) {
  if (pendingInvite === link) return;
  pendingInvite = link;
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
const read = () => pendingInvite;

/** The WhatsApp invite link shared into the app and not used yet, or null. */
export const usePendingInvite = () => useSyncExternalStore(subscribe, read, read);
