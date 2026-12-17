import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { useActiveSession } from './use-active-session';
import { useSessionChangedSync } from './use-session-changed-sync';

import {
    createKeyedStorage,
    createSessionFlag,
    createStorageFlag,
    useStorageValue,
    useToasts,
} from '@/lib/hooks/common';

const noticeShown = createKeyedStorage((id) =>
    createSessionFlag(`session-notice:${id}`)
);

const pillDismissed = createKeyedStorage((id) =>
    createStorageFlag(`session-pill-dismissed:${id}`, false)
);

export function useSessionLiveNotice(
    campaignId: string,
    { canJoin, onJoin }: { canJoin: boolean; onJoin: () => void }
) {
    const t = useTranslations('common.sessionNotice');

    const tCall = useTranslations('call');

    const { toasts, push, dismiss: dismissToast } = useToasts();

    const { data } = useActiveSession(campaignId);

    const sessionId = data?.session?.id ?? null;

    const announced = useRef(new Set<string>());

    const dismissedStore = pillDismissed(sessionId ?? '');

    const dismissed = useStorageValue(dismissedStore, false);

    const announceStarted = useEffectEvent(() => {
        if (!sessionId || announced.current.has(sessionId)) return;

        announced.current.add(sessionId);

        const shown = noticeShown(sessionId);

        if (shown.get()) return;

        shown.set(true);
        push({
            id: `started-${sessionId}`,
            text: t('started'),
            action: canJoin
                ? { label: tCall('join'), onClick: onJoin }
                : undefined,
        });
    });

    useEffect(() => {
        if (sessionId) announceStarted();
    }, [sessionId]);

    useSessionChangedSync(campaignId, (event) => {
        if (event.active) return;

        push({ id: `ended-${event.sessionId}`, text: t('ended') });
    });

    const dismiss = useCallback(() => {
        if (sessionId) dismissedStore.set(true);
    }, [sessionId, dismissedStore]);

    const live = !canJoin && !!sessionId && !dismissed;

    return { live, dismiss, toasts, dismissToast };
}
