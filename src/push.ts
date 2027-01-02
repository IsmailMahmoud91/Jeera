import { requireOptionalNativeModule } from 'expo';
import Constants from 'expo-constants';
import { AppState, Linking, Platform } from 'react-native';

import { api } from '@/data/api';
import { colors } from '@/theme';

/**
 * Notifications on the phone. Everything goes through here, because an installed build from
 * before notifications existed has no native part for them: loading the library there would
 * crash the app, so it is only loaded when that part is present.
 */
type Library = typeof import('expo-notifications');

let library: Library | null | undefined;
const load = (): Library | null => {
  if (library === undefined) {
    library =
      Platform.OS !== 'web' && requireOptionalNativeModule('ExpoPushTokenManager')
        ? (require('expo-notifications') as Library)
        : null;
  }
  return library;
};

/** "off": can be asked. "blocked": only the phone's settings can turn it on. "none": this build has no notifications. */
export type PushState = 'on' | 'off' | 'blocked' | 'none';

let token: string | null = null;
let openRoom: string | null = null;

/** The chat on screen: its own messages do not also pop up as notifications. */
export const setOpenRoom = (id: string | null) => {
  openRoom = id;
};

export async function getPushState(): Promise<PushState> {
  const lib = load();
  if (!lib) return 'none';
  const permission = await lib.getPermissionsAsync();
  return permission.granted ? 'on' : permission.canAskAgain ? 'off' : 'blocked';
}

/** Tells the server this phone belongs to the signed-in person. Needs permission already given. */
export async function registerPhone(): Promise<void> {
  const lib = load();
  if (!lib || (await getPushState()) !== 'on') return;
  if (Platform.OS === 'android') {
    // Android shows nothing for a channel that does not exist yet.
    await lib.setNotificationChannelAsync('chat', {
      name: 'رسايل الجيران',
      importance: lib.AndroidImportance.HIGH,
      lightColor: colors.primary,
    });
    await lib.setNotificationChannelAsync('requests', {
      name: 'طلبات الانضمام',
      importance: lib.AndroidImportance.HIGH,
      lightColor: colors.primary,
    });
  }
  const { data } = await lib.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId });
  token = data;
  await api.savePushToken(data, Platform.OS === 'ios' ? 'ios' : 'android');
}

/** Asks for permission, or opens the phone's settings when it can no longer be asked. */
export async function turnOnPush(): Promise<PushState> {
  const lib = load();
  if (!lib) return 'none';
  if ((await getPushState()) === 'blocked') {
    await Linking.openSettings();
    return 'blocked';
  }
  await lib.requestPermissionsAsync();
  const state = await getPushState();
  if (state === 'on') await registerPhone();
  return state;
}

/** Before signing out, so the next person on this phone does not get these messages. */
export async function forgetPhone(): Promise<void> {
  if (token) await api.dropPushToken(token).catch(() => undefined);
  token = null;
  await load()?.dismissAllNotificationsAsync().catch(() => undefined);
}

const PATH = /^\/(chat|admin|status)\/[0-9a-f-]{36}$/;
const pathOf = (data: unknown): string | null => {
  const path = (data as { path?: unknown } | undefined)?.path;
  return typeof path === 'string' && PATH.test(path) ? path : null;
};

/**
 * Starts listening. `onOpen` gets the screen a tapped notification points to, including the
 * tap that started the app. `onArrive` runs when one comes in while the app is open.
 */
export function listenForPush(onOpen: (path: string) => void, onArrive: () => void): () => void {
  const lib = load();
  if (!lib) return () => undefined;
  lib.setNotificationHandler({
    handleNotification: async (n) => {
      const path = pathOf(n.request.content.data);
      const reading = AppState.currentState === 'active' && openRoom !== null && path === `/chat/${openRoom}`;
      return { shouldShowBanner: !reading, shouldShowList: !reading, shouldPlaySound: !reading, shouldSetBadge: false };
    },
  });
  const open = (response: { notification: { request: { content: { data?: unknown } } } } | null) => {
    const path = pathOf(response?.notification.request.content.data);
    if (path) onOpen(path);
  };
  const first = lib.getLastNotificationResponse();
  if (first) {
    lib.clearLastNotificationResponse();
    open(first);
  }
  const taps = lib.addNotificationResponseReceivedListener(open);
  const arrivals = lib.addNotificationReceivedListener(onArrive);
  return () => {
    taps.remove();
    arrivals.remove();
  };
}
