import { describe, expect, it } from 'vitest';

import { BRANCHES } from '@/data/library/branches';
import { PERSONAL } from '@/data/library/personal';
import { SPELLS } from '@/data/library/spells';
import { UNITS } from '@/data/library/units';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { SpellDefinitionSchema } from '@/lib/utils/spells/model/schema';

const skill = (key: string) =>
    [...BRANCHES.flatMap((b) => [...b.levels, ...b.slots.flat(), ...b.spares])]
        .concat(PERSONAL)
        .find((s) => s.key === key);

describe('P12 HOMM skills', () => {
    it('compensation procs a 25% single-target enemy spell of level 1-3', () => {
        const flag = skill('compensation')?.abilities[0].effects[0];

        expect(flag).toMatchObject({
            kind: 'flag',
            flag: 'castSpellOnHit',
            chance: 25,
        });
        expect(EffectSchema.safeParse(flag).success).toBe(true);

        const ids =
            flag?.kind === 'flag' && 'spellIds' in flag ? (flag.spellIds ?? []) : [];

        expect(ids).toHaveLength(13);

        for (const key of ids) {
            const spell = SPELLS.find((s) => s.key === key);

            expect(spell, key).toBeDefined();
            expect(spell?.level).toBeGreaterThanOrEqual(1);
            expect(spell?.level).toBeLessThanOrEqual(3);
            expect(spell?.definition.targeting.kind, key).toBe('enemy');
        }
    });

    it('chosen-elemental grants a chooseOne spell over the four summons', () => {
        const granted = skill('chosen-elemental')?.grantedSpellKey;

        expect(granted).toBe('summon-chosen-elemental');

        const spell = SPELLS.find((s) => s.key === granted);

        expect(SpellDefinitionSchema.safeParse({
                raceModifiers: [],
                ...spell?.definition,
            }).success).toBe(
            true
        );

        const choose = spell?.definition.effects[0];

        expect(choose?.kind).toBe('chooseOne');

        const unitIds =
            choose?.kind === 'chooseOne'
                ? choose.options.map((o) =>
                      o.kind === 'summon' ? o.unitId : ''
                  )
                : [];

        expect(unitIds).toEqual([
            'neutral-fire-elemental',
            'neutral-water-elemental',
            'neutral-air-elemental',
            'neutral-earth-elemental',
        ]);

        for (const id of unitIds)
            expect(
                UNITS.some((u) => u.key === id),
                id
            ).toBe(true);
    });

    it('eternal-warriors doubles the chosen elemental too', () => {
        const flag = skill('eternal-warriors')?.abilities[0].effects[0];

        expect(
            flag?.kind === 'flag' &&
                'spellIds' in flag &&
                flag.spellIds?.includes('summon-chosen-elemental')
        ).toBe(true);
    });

    it('personal-zehir no longer claims an engine school unlock', () => {
        const z = PERSONAL.find((p) => p.key === 'personal-zehir');

        expect(z?.abilities.some((a) => a.id === 'zehir-all-schools')).toBe(
            false
        );
        expect(
            z?.abilities
                .flatMap((a) => a.effects)
                .some((e) => e.kind === 'note')
        ).toBe(false);
    });
});
