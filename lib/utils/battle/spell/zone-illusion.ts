import type { BattleMapConfig } from '@/types/battle-grid';

/** Walking into an illusion is physical contact: the mover sees through it, and a hidden one shows itself. */
export function touchIllusion(
    map: BattleMapConfig,
    zoneId: string,
    moverId: string
): BattleMapConfig {
    const zone = map.spellZones?.[zoneId];

    if (!zone?.illusion && !zone?.revealOnTrigger) return map;

    const known = zone.seenThroughBy ?? [];

    const reveal = zone.revealOnTrigger && zone.hidden;

    const learn = zone.illusion && !known.includes(moverId);

    if (!reveal && !learn) return map;

    const { hidden: _hidden, ...open } = zone;

    return {
        ...map,
        spellZones: {
            ...map.spellZones,
            [zoneId]: {
                ...(reveal ? open : zone),
                ...(learn && { seenThroughBy: [...known, moverId] }),
            },
        },
    };
}
