'use client';

import { CallJoinPill } from '@/components/call/CallJoinPill';
import { CallRoomBox } from '@/components/call/CallRoomBox';
import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import {
    useCall,
    useCallDockSlot,
    useCallEntryPoint,
    useCallSession,
} from '@/lib/hooks/call';
import { useActiveSession } from '@/lib/hooks/sessions';

/** What the grid draws instead of the floating join pill */
function useWorldJoin() {
    const { status, availability } = useCall();

    const { campaignId, isDM } = useCallSession();

    const session = useActiveSession(campaignId).data?.session;

    const idle = status === 'idle' || status === 'connecting';

    const offered =
        idle &&
        !(status === 'idle' && !(session && availability?.configured));

    return { idle, offered, isDM };
}

function CallRoom() {
    const bind = useCallDockSlot('battle');

    return (
        <CallRoomBox>
            <div ref={bind} />
        </CallRoomBox>
    );
}

/** a narrower path slot cannot hold the worded pill and the map path side by side */
const WORDED_PILL_SLOT_PX = 400;

function JoinPill({ isDM, compact }: { isDM: boolean; compact?: boolean }) {
    return (
        <span className="pointer-events-auto shrink-0">
            <CallJoinPill isDM={isDM} compact={compact} />
        </span>
    );
}

export function WorldCallBlock() {
    const { idle, offered, isDM } = useWorldJoin();

    useCallEntryPoint(offered || !idle);

    if (!idle) return <CallRoom />;

    return offered ? <JoinPill isDM={isDM} /> : null;
}

/** For a grid without the call block: a call the user is in still floats */
export function WorldCallPill() {
    const { offered, isDM } = useWorldJoin();

    const slot = useHudSlot();

    useCallEntryPoint(offered);

    const compact = !!slot && slot.px.w < WORDED_PILL_SLOT_PX;

    return offered ? <JoinPill isDM={isDM} compact={compact} /> : null;
}
