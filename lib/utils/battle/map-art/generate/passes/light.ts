import type { BiomeDef } from '../biomes';
import type { GenParams, GenTimeOfDay } from '../types';
import type { Pass } from './pass';

import { AMBIENT_TINTS } from '@/lib/constants/map-art/lights';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { unitOf } from '@/lib/utils/battle/grid/layout';
import type { MapArtScene } from '@/types/maps/battle-map';

interface Lamp {
    radius: number;
    color: string;
    intensity: number;
    /** also lit by day */
    always: boolean;
}

export const STAMP_LAMPS: Readonly<Record<string, Lamp>> = {
    campfire: { radius: unitOf(5), color: '#ff6a3d', intensity: 0.9, always: true },
    brazier: { radius: unitOf(4), color: '#ffb347', intensity: 0.8, always: false },
};

export const HOUSE_LAMP = { color: '#ffcf70', intensity: 0.8 } as const;

// 0 / 0.4 / 0.75 land on none / dim / darkness of ART_AMBIENT_THRESHOLDS
const DARKNESS: Record<GenTimeOfDay, number> = { day: 0, dusk: 0.4, night: 0.75 };

const DEFAULT_TINT: Record<GenTimeOfDay, string> = {
    day: 'none',
    dusk: 'dusk',
    night: 'night',
};

export function ambientFor(p: GenParams, b: BiomeDef): MapArtScene['ambient'] {
    const id = b.ambientTint[p.timeOfDay] ?? DEFAULT_TINT[p.timeOfDay];

    return {
        tint: AMBIENT_TINTS.find((t) => t.id === id)?.color ?? '#000000',
        darkness: DARKNESS[p.timeOfDay],
    };
}

export const lightPass: Pass = (d, p) => {
    for (const s of d.stamps) {
        const lamp = STAMP_LAMPS[s.asset];

        if (!lamp || (!lamp.always && p.timeOfDay === 'day')) continue;

        if (d.lights.length >= MAP_ART_LIMITS.lights) return;

        d.lights.push({
            id: `gen-light-${d.lights.length}`,
            x: s.x,
            y: s.y,
            radius: lamp.radius,
            color: lamp.color,
            intensity: lamp.intensity,
        });
    }
};
