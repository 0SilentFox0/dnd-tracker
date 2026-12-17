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
            edge="right"
            className="pointer-events-none absolute top-14 right-[calc(0.75rem+var(--hud-dm-w,0px)+var(--hud-dock-side-w,0px))] z-20"
        >
            <div ref={bindSlot} className="pointer-events-auto w-[196px]" />
        </HudBlock>
    );
}
