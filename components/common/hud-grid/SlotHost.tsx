'use client';

import { useEffect, useState } from 'react';

import { type HudHost, useHudSlot } from './hud-slot-context';

/** Lives inside a slot and hands its node out to whoever portals into the block */
export function SlotHost({ bind }: { bind: (host: HudHost | null) => void }) {
    const value = useHudSlot();

    const [el, setEl] = useState<HTMLDivElement | null>(null);

    useEffect(() => {
        bind(el && value ? { el, value } : null);

        return () => bind(null);
    }, [el, value, bind]);

    return (
        <div
            ref={setEl}
            data-hud-host=""
            // the zone's anchor, as for a block drawn straight in its slot
            className="pointer-events-none flex size-full flex-col gap-1 [align-items:inherit] [justify-content:inherit]"
            data-side={value?.side}
        />
    );
}
