import { describe, expect, it } from 'vitest';

import { EffectSchema } from '@/lib/utils/abilities/schema';
import { SpellDefinitionSchema } from '@/lib/utils/spells/model/schema';
import { HEROES, packAbilities, packSpell } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const firstEffect = (skill: string) =>
    packAbilities('skills', skill)[0].effects[0];

describe('P12 HOMM skills', () => {
    it('compensation procs a 25% single-target enemy spell of level 1-3', () => {
        const flag = firstEffect('compensation');

        expect(flag).toMatchObject({
            kind: 'flag',
            flag: 'castSpellOnHit',
            chance: 25,
        });
        expect(EffectSchema.safeParse(flag).success).toBe(true);

        const ids =
            flag.kind === 'flag' && 'spellIds' in flag ? (flag.spellIds ?? []) : [];

        expect(ids).toHaveLength(13);

        for (const key of ids) {
            const { level, definition } = packSpell(key);

            expect(level).toBeGreaterThanOrEqual(1);
            expect(level).toBeLessThanOrEqual(3);
            expect(definition.targeting.kind, key).toBe('enemy');
        }
    });

    it('chosen-elemental grants a chooseOne spell over the four summons', () => {
        const granted = HEROES.bySlug('skills', 'chosen-elemental')
            .grantedSpellId;

        expect(granted).toBe('summon-chosen-elemental');

        const { definition } = packSpell('summon-chosen-elemental');

        expect(SpellDefinitionSchema.safeParse(definition).success).toBe(true);

        const [choose] = definition.effects;

        expect(choose.kind).toBe('chooseOne');

        const unitIds =
            choose.kind === 'chooseOne'
                ? choose.options.map((o) =>
                      o.kind === 'summon' ? (o.unitId ?? '') : ''
                  )
                : [];

        expect(unitIds).toEqual([
            'neutral-fire-elemental',
            'neutral-water-elemental',
            'neutral-air-elemental',
            'neutral-earth-elemental',
        ]);

        for (const id of unitIds)
            expect(HEROES.bySlug('units', id).raceId, id).toBeUndefined();
    });

    it('eternal-warriors doubles the chosen elemental too', () => {
        const flag = firstEffect('eternal-warriors');

        expect(
            flag.kind === 'flag' &&
                'spellIds' in flag &&
                flag.spellIds?.includes('summon-chosen-elemental')
        ).toBe(true);
    });

    it('personal-zehir no longer claims an engine school unlock', () => {
        const abilities = packAbilities('skills', 'personal-zehir');

        expect(abilities.length).toBeGreaterThan(0);
        expect(abilities.some((a) => a.id === 'zehir-all-schools')).toBe(false);
        expect(
            abilities.flatMap((a) => a.effects).some((e) => e.kind === 'note')
        ).toBe(false);
    });
});
