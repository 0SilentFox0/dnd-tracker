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
            className="pointer-events-none flex size-full flex-col gap-1 data-[side=bottom]:justify-end data-[side=left]:items-start data-[side=right]:items-end data-[side=bottom]:items-center data-[side=top]:items-center"
            data-side={value?.side}
        />
    );
}
