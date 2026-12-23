'use client';

import { useState } from 'react';

import type { ShowState } from '@/types/show';

const screenKey = (show: ShowState | null) => {
    if (show?.curtain) return 'curtain';

    if (show?.battle) return `battle:${show.battle.id}`;

    if (show?.world) return `world:${show.world.mapId}`;

    return show?.slide ? `slide:${show.slide.id}` : 'idle';
};

/** True once what the players see differs from the first loaded state. */
export function useScreenChange(show: ShowState | null, loaded: boolean) {
    const [seen, setSeen] = useState<string | null>(null);

    const [changed, setChanged] = useState(false);

    const key = loaded ? screenKey(show) : null;

    if (key !== null && key !== seen) {
        setSeen(key);

        if (seen !== null) setChanged(true);
    }

    return changed;
}
