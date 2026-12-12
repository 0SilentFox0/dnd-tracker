import type { LightLevel } from '@/lib/constants/battle-light';
import type { MapLight } from '@/types/battle-grid';
import type { MapArtLight } from '@/types/battle-map';

export const ART_AMBIENT_THRESHOLDS = { darkness: 0.66, dim: 0.15 } as const;

export function ambientLevelOf(darkness: number): Extract<LightLevel, 'dim' | 'darkness'> | undefined {
    if (darkness > ART_AMBIENT_THRESHOLDS.darkness) return 'darkness';

    if (darkness > ART_AMBIENT_THRESHOLDS.dim) return 'dim';

    return undefined;
}

export function artLightsToMapLights(lights: MapArtLight[]): MapLight[] {
    return lights.map(({ x, y, radius, color, intensity }) => ({
        x,
        y,
        radius,
        color,
        intensity,
        flicker: 0,
    }));
}
