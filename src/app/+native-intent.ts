import { getCreateDraft } from '@/state/createDraft';

/**
 * On iPhone a share from another app opens جيرة with a special address that is not a
 * screen. Send it to the create form the person left, or to the start of the app;
 * the shared link itself is picked up by ShareCatcher.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes('dataUrl=')) {
      const draft = getCreateDraft();
      return draft ? `/join/${draft.buildingId}` : '/';
    }
    return path;
  } catch {
    return '/';
  }
}
