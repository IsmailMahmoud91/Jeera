import { useSyncExternalStore } from 'react';

import { api } from '@/data/api';
import type { ChatRoom } from '@/data/types';

/** How many messages wait across the person's rooms, for the badge on the chat tab. */
let total = 0;
const listeners = new Set<() => void>();

/** Muted rooms keep their own count in the list, but do not light the badge. */
export function setUnreadFrom(rooms: ChatRoom[]) {
  const next = rooms.reduce((n, r) => n + (r.muted ? 0 : r.unread), 0);
  if (next === total) return;
  total = next;
  listeners.forEach((notify) => notify());
}

export const refreshUnread = () =>
  api
    .listChatRooms()
    .then(setUnreadFrom)
    .catch(() => undefined);

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
const read = () => total;

export const useUnread = () => useSyncExternalStore(subscribe, read, read);
