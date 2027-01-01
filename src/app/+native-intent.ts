import { getLinkTarget } from '@/state/createDraft';

/**
 * On iPhone a share from another app opens جيرة with a special address that is not a
 * screen. Send it to the admin screen the person left, or to the start of the app;
 * the shared link itself is picked up by ShareCatcher.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes('dataUrl=')) {
      const target = getLinkTarget();
      return target ? `/admin/${target}` : '/';
    }
    return path;
  } catch {
    return '/';
  }
}
