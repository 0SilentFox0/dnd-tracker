import type { BattleMapConfig } from '@/types/battle-grid';

export interface MovableZone {
    id: string;
    kind: 'zone' | 'sensor';
    name: string;
    feet: number;
}

export function movableZonesOf(
    map: BattleMapConfig | null | undefined,
    casterId: string,
    by: 'action' | 'bonusAction'
): MovableZone[] {
    const zones = Object.entries(map?.spellZones ?? {})
        .filter(
            ([, z]) =>
                z.casterId === casterId &&
                (z.move?.by === by ||
                    (by === 'bonusAction' &&
                        (z.move?.by === 'free' ||
                            (z.move?.by === 'drift' && z.move.steer))))
        )
        .map(([id, z]) => ({
            id,
            kind: 'zone' as const,
            name: z.spellName,
            feet: z.move?.feet ?? 0,
        }));

    const sensors = Object.entries(map?.sensors ?? {})
        .filter(
            ([, s]) => s.casterId === casterId && s.eye && s.move?.by === by
        )
        .map(([id, s]) => ({
            id,
            kind: 'sensor' as const,
            name: s.spellName,
            feet: s.move?.feet ?? 0,
        }));

    return [...zones, ...sensors];
}
