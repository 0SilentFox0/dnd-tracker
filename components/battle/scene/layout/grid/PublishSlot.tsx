'use client';

import { useEffect } from 'react';

import { type HudSlotValue, useHudSlot } from './hud-slot-context';

/** Hands the box of its slot to whoever draws the block from outside it */
export function PublishSlot({
    bind,
}: {
    bind: (value: HudSlotValue | null) => void;
}) {
    const value = useHudSlot();

    useEffect(() => {
        bind(value);

        return () => bind(null);
    }, [value, bind]);

    return null;
}
