import { describe, expect, it } from 'vitest';

import { collectCharacterAbilities, collectUnitAbilities } from '../collect';

import { composition } from '@/lib/utils/rules/systems/catalog';
import { packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const orcs = {
    id: 'orcs',
    name: 'Orcs',
    abilities: packAbilities('races', 'orcs'),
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

    it('the orc race limits its heroes to own level-0 spells', () => {
        expect(
            packAbilities('races', 'orcs').flatMap((a) => a.effects)
        ).toContainEqual({
            kind: 'flag',
            flag: 'noSpellcasting',
            allowOwnUpToLevel: 0,
        });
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
