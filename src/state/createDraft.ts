import { useSyncExternalStore } from 'react';

/**
 * Two small in-memory notes that connect a trip to WhatsApp with the screen it started from.
 *
 * - The link target is the building whose admin is adding a WhatsApp link right now, so
 *   a link shared from WhatsApp can bring them back to that building's admin screen.
 * - The pending invite holds a WhatsApp link that arrived through the share menu until
 *   the link form picks it up.
 *
 * Both live only while the app stays in memory.
 */
let linkTarget: string | null = null;

export const getLinkTarget = () => linkTarget;
export const setLinkTarget = (buildingId: string | null) => {
  linkTarget = buildingId;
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
