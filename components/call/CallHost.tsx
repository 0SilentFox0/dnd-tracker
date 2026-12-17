'use client';

import dynamic from 'next/dynamic';

import { CallDockFrame } from './CallDockFrame';
import { CallJoinPill } from './CallJoinPill';

import { useCall, useCallDockTarget, useCallSession } from '@/lib/hooks/call';
import { useActiveSession } from '@/lib/hooks/sessions';

const CallRoom = dynamic(
    () => import('./room/CallRoom').then((m) => m.CallRoom),
    { ssr: false }
);

export function CallHost({ campaignId }: { campaignId: string }) {
    const { room, isDM } = useCallSession();

    const { availability } = useCall();

    const { data } = useActiveSession(campaignId);

    const inBattle = useCallDockTarget()?.variant === 'battle';

    if (room) return <CallRoom />;

    if (!data?.session || !availability?.configured || inBattle) return null;

    return (
        <CallDockFrame>
            <CallJoinPill isDM={isDM} />
        </CallDockFrame>
    );
}
