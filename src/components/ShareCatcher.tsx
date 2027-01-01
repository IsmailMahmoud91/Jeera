import { router } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';

import { findInvite } from '@/data/invite';
import { getLinkTarget, setPendingInvite } from '@/state/createDraft';

/**
 * Receives "share link" from inside a WhatsApp group. The invite link is kept for the
 * link form, and the admin is taken back to the building they were linking, if there is one.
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
    const target = getLinkTarget();
    if (target) router.navigate({ pathname: '/admin/[id]', params: { id: target } });
  }, [hasShareIntent, shareIntent, resetShareIntent]);

  return null;
}
