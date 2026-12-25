export function queryOf(e: any) {
    if (e.kind === 'modifyStat') return { stat: e.stat };

    if (e.kind === 'damageBonus')
        return {
            damage: {
                kind:
                    e.filter?.kind === 'all' || e.filter?.kind === 'physical'
                        ? 'melee'
                        : (e.filter?.kind ?? 'melee'),
                school: e.filter?.school ?? null,
            },
        };

    if (e.kind === 'flag') return { flag: e.flag };

    return null;
}

export const BAKED = new Set([
    'strength',
    'dexterity',
    'constitution',
    'intelligence',
    'wisdom',
    'charisma',
    'maxHp',
    'initiative',
    'spellSlots',
    'speed',
]);
