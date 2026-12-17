'use client';

import { SessionLiveNotice } from './SessionLiveNotice';

import {
    useActiveSession,
    useSessionChangedSync,
    useSessionIdleWatch,
} from '@/lib/hooks/sessions';

function DmSessionWatch({ campaignId }: { campaignId: string }) {
    const { data } = useActiveSession(campaignId);

    useSessionChangedSync(campaignId);
    useSessionIdleWatch(campaignId, data?.session ?? null);

    return null;
}

export function GameSessionHost({
    campaignId,
    isDM,
}: {
    campaignId: string;
    isDM: boolean;
}) {
    return isDM ? (
        <DmSessionWatch campaignId={campaignId} />
    ) : (
        <SessionLiveNotice campaignId={campaignId} />
    );
}
