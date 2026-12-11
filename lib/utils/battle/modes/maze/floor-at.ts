import type { MazeLook } from '@/types/battle-grid';

export function floorAt(look: MazeLook, x: number, y: number): number {
    const zones = look.zones ?? [];

    for (let i = zones.length - 1; i >= 0; i--) {
        const { rect, floor } = zones[i];

        if (
            x >= rect.x &&
            y >= rect.y &&
            x < rect.x + rect.w &&
            y < rect.y + rect.h
        )
            return floor;
    }

    return look.floor;
}
