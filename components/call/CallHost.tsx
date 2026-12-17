'use client';

import dynamic from 'next/dynamic';

import { CallDockFrame } from './CallDockFrame';
import { CallJoinPill } from './CallJoinPill';

import {
    useCall,
    useCallDockTarget,
    useCallSession,
    useHasCallEntryPoint,
} from '@/lib/hooks/call';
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

    const hasEntry = useHasCallEntryPoint();

    if (room) return <CallRoom />;

    if (!data?.session || !availability?.configured || inBattle || hasEntry) return null;

    return (
        <CallDockFrame>
            <CallJoinPill isDM={isDM} />
        </CallDockFrame>
    );
}
