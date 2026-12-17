'use client';

import { CallToolTile } from '@/components/call/CallToolTile';
import { useActiveSession } from '@/lib/hooks/sessions';

export function PlayerCallButton({ campaignId }: { campaignId: string }) {
    const { data } = useActiveSession(campaignId);

    if (!data?.session) return null;

    return <CallToolTile variant="page" look="button" />;
}
