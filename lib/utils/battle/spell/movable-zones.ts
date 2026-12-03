import type { BattleMapConfig } from '@/types/battle-grid';

export interface MovableZone {
    id: string;
    name: string;
    feet: number;
}

export function movableZonesOf(
    map: BattleMapConfig | null | undefined,
    casterId: string,
    by: 'action' | 'bonusAction'
): MovableZone[] {
    return Object.entries(map?.spellZones ?? {})
        .filter(([, z]) => z.casterId === casterId && z.move?.by === by)
        .map(([id, z]) => ({ id, name: z.spellName, feet: z.move?.feet ?? 0 }));
}
