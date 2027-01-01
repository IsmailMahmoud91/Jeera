import { router } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';

import { findInvite } from '@/data/invite';
import { getCreateDraft, setPendingInvite } from '@/state/createDraft';

/**
 * Receives "share link" from inside a WhatsApp group. The invite link is kept for the
 * create form, and the person is taken back to the form they left, if there is one.
 * Anything shared that is not a WhatsApp group invite is ignored.
 */
export function ShareCatcher() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (!hasShareIntent) return;
    const link = findInvite(`${shareIntent.webUrl ?? ''} ${shareIntent.text ?? ''}`);
    resetShareIntent();
    if (!link) return;
    setPendingInvite(link);
    const draft = getCreateDraft();
    if (draft) router.navigate({ pathname: '/join/[id]', params: { id: draft.buildingId } });
  }, [hasShareIntent, shareIntent, resetShareIntent]);

  return null;
}
