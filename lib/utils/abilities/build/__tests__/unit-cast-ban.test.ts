import { describe, expect, it } from 'vitest';

import { collectCharacterAbilities, collectUnitAbilities } from '../collect';

import { RACE_PASSIVES } from '@/data/library/race-passives';
import { composition } from '@/lib/utils/rules/systems/catalog';

// Orc heroes may cast now, so the ban is exercised on a race that still carries it.
const orcs = {
    id: 'orcs',
    name: 'Orcs',
    abilities: [
        ...RACE_PASSIVES.orcs.trait,
        {
            id: 'cast-ban',
            name: 'Ban',
            trigger: { event: 'passive' as const },
            effects: [{ kind: 'flag' as const, flag: 'noSpellcasting' as const }],
        },
    ],
};

const flagsOf = (abilities: { effects: { kind: string; flag?: string }[] }[]) =>
    abilities.flatMap((a) =>
        a.effects.filter((e) => e.kind === 'flag').map((e) => e.flag)
    );

describe('race casting ban', () => {
    it('does not reach units, so caster units keep their stat-block spells', () => {
        const flags = flagsOf(
            collectUnitAbilities({ id: 'u', name: 'Shaman' }, orcs)
        );

        expect(flags).not.toContain('noSpellcasting');
        expect(flags).toContain('conditionImmunity');
    });

    it('orc heroes carry no ban of their own', () => {
        expect(
            flagsOf(RACE_PASSIVES.orcs.trait)
        ).not.toContain('noSpellcasting');
    });

    it('still applies to heroes of the race', () => {
        const flags = flagsOf(
            collectCharacterAbilities(
                { skills: [], race: orcs, artifacts: [], completedSets: [] },
                composition({ key: 'homm' })
            )
        );

        expect(flags).toContain('noSpellcasting');
    });

    it('keeps the other race abilities on units', () => {
        const kept = collectUnitAbilities({ id: 'u', name: 'Shaman' }, orcs);

        expect(kept.some((a) => a.id === 'orcs-fighting-style')).toBe(true);
    });
});
