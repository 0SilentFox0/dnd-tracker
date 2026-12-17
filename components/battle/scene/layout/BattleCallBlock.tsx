'use client';

import { HudBlock } from './HudBlock';

import {
    useCall,
    useCallDockSlot,
    useTokenCams,
    useTokenCamsHotkey,
} from '@/lib/hooks/call';

export function BattleCallBlock() {
    const { status } = useCall();

    const bindSlot = useCallDockSlot('battle');

    useTokenCamsHotkey(useTokenCams().available);

    if (status === 'idle') return null;

    return (
        <HudBlock
            block="call"
            edge="left"
            className="pointer-events-none absolute top-[4.5rem] bottom-[13rem] left-3 z-20"
        >
            <div
                ref={bindSlot}
                className="pointer-events-auto max-h-full w-[196px] overflow-y-auto"
            />
        </HudBlock>
    );
}
