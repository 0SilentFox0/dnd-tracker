'use client';

import {
    useCallback,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { useActiveSession } from './use-active-session';
import { useSessionChangedSync } from './use-session-changed-sync';

import { useCall } from '@/lib/hooks/call/call-context';
import { useToasts } from '@/lib/hooks/common';

const NOTICE_KEY = (id: string) => `session-notice:${id}`;

const DISMISS_KEY = (id: string) => `session-pill-dismissed:${id}`;

const storageGet = (area: 'session' | 'local', key: string): boolean => {
    try {
        const store =
            area === 'session' ? window.sessionStorage : window.localStorage;

        return store.getItem(key) === '1';
    } catch {
        return false;
    }
};

const storageSet = (area: 'session' | 'local', key: string): void => {
    try {
        const store =
            area === 'session' ? window.sessionStorage : window.localStorage;

        store.setItem(key, '1');
    } catch {
        // blocked storage: the notice may repeat after a reload
    }
};

export function useSessionLiveNotice(campaignId: string) {
    const t = useTranslations('common.sessionNotice');

    const { toasts, push, dismiss: dismissToast } = useToasts();

    const tCall = useTranslations('call');

    const call = useCall();

    const canJoin = !!call.availability?.voice;

    const { data } = useActiveSession(campaignId);

    const sessionId = data?.session?.id ?? null;

    const announced = useRef(new Set<string>());

    const [dismissedIds, setDismissedIds] = useState<string[]>([]);

    const announceStarted = useEffectEvent(() => {
        if (!sessionId || announced.current.has(sessionId)) return;

        announced.current.add(sessionId);

        if (storageGet('session', NOTICE_KEY(sessionId))) return;

        storageSet('session', NOTICE_KEY(sessionId));
        push({
            id: `started-${sessionId}`,
            text: t('started'),
            action: canJoin
                ? { label: tCall('join'), onClick: () => call.join() }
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
        if (!sessionId) return;

        storageSet('local', DISMISS_KEY(sessionId));
        setDismissedIds((ids) => [...ids, sessionId]);
    }, [sessionId]);

    const live =
        !canJoin &&
        !!sessionId &&
        !dismissedIds.includes(sessionId) &&
        !storageGet('local', DISMISS_KEY(sessionId));

    return { live, dismiss, toasts, dismissToast };
}
