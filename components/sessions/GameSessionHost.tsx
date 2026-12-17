'use client';

import { SessionLiveNotice } from './SessionLiveNotice';

import { useCallPresence } from '@/lib/hooks/call';
import {
    useActiveSession,
    useSessionChangedSync,
    useSessionIdleWatch,
} from '@/lib/hooks/sessions';

function DmSessionWatch({ campaignId }: { campaignId: string }) {
    const { data } = useActiveSession(campaignId);

    const { participants } = useCallPresence();

    useSessionChangedSync(campaignId);
    useSessionIdleWatch(campaignId, data?.session ?? null, participants);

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
