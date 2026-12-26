'use client';

import { useTranslations } from 'next-intl';

import { sessionKeys } from './keys';

import { endSession, startSession,type StartSessionBody } from '@/lib/api/sessions';
import { useCrudMutation } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world/keys';
import type { SessionEndReason } from '@/types/campaign/sessions';

export function useStartSession(campaignId: string) {
    const t = useTranslations('session.errors');

    return useCrudMutation({
        mutationFn: (body: StartSessionBody | void) =>
            startSession(campaignId, body ?? {}),
        invalidateKeys: () => [
            sessionKeys.all(campaignId),
            worldKeys.sessions(campaignId),
        ],
        errorText: t('start'),
    });
}

export function useEndSession(campaignId: string) {
    const t = useTranslations('session.errors');

    return useCrudMutation({
        mutationFn: ({
            sessionId,
            reason,
        }: {
            sessionId: string;
            reason?: Exclude<SessionEndReason, 'replaced'>;
        }) => endSession(campaignId, sessionId, reason),
        invalidateKeys: () => [
            sessionKeys.all(campaignId),
            worldKeys.sessions(campaignId),
        ],
        errorText: t('end'),
    });
}
