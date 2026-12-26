import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { castSpell } from '@/lib/utils/battle/spell';
import { withInlineDefinition } from '@/lib/utils/battle/spell/source/inline-grant';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const effectsOf = (slug: string) =>
    (get(slug)?.spellEffects ?? []) as SpellEffect[];

const cast = (
    slug: string,
    level: number,
    o: { castLevel?: number; heroLevel?: number; option?: number } = {}
) => {
    const base = makeParticipant({ id: 'c', level: o.heroLevel });

    const castLevel = o.castLevel ?? level;

    const c: BattleParticipant = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { [castLevel]: { max: 1, current: 1 } },
        },
    };

    const ally = makeParticipant({ id: 'a' });

    const spell: CastableSpell = {
        id: slug,
        name: slug,
        level,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: get(slug).targeting ?? { kind: 'self' },
            resolution: { kind: 'auto' },
            effects: effectsOf(slug),
            raceModifiers: [],
        },
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: ['a'],
        allParticipants: [c, ally],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.5,
        castLevel,
        slotKey: level === 0 ? undefined : String(castLevel),
        ...(o.option !== undefined && { optionIndex: o.option }),
    });

    return r.allParticipantsUpdated as BattleParticipant[];
};

const grantsOf = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)?.spellcasting.grants ?? [];

describe('p11d grant-cast data', () => {
    it('effects satisfy the schema', () => {
        for (const slug of [
            'conjure-fey',
            'dragons-breath',
            'flame-blade',
            'produce-flame',
            'resistance',
        ])
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('flame-blade at slot 4 grants a 5d6 attack, 3d6 at the base slot', () => {
        expect(
            grantsOf(cast('flame-blade', 2, { castLevel: 4 }), 'c')[0].inline
                ?.dice
        ).toBe(5);
        expect(grantsOf(cast('flame-blade', 2), 'c')[0].inline?.dice).toBe(3);
    });

    it('conjure-fey grants a spirit attack that grows by 1d12 per slot level', () => {
        expect(
            grantsOf(cast('conjure-fey', 6, { castLevel: 7 }), 'c')[0].inline
                ?.dice
        ).toBe(4);
    });

    it('produce-flame: the cast itself deals no damage and the hurl scales with hero level', () => {
        const spell = get('produce-flame');

        expect(spell.targeting).toEqual({ kind: 'self' });
        expect(
            effectsOf('produce-flame').some((e) => e.kind === 'dealDamage')
        ).toBe(false);

        const g = grantsOf(cast('produce-flame', 0, { heroLevel: 11 }), 'c')[0];

        expect(g.inline?.dice).toBe(3);
        expect(g.inline?.dieSides).toBe(8);
        expect(
            withInlineDefinition(
                {
                    id: 'p',
                    name: 'p',
                    level: 0,
                    groupId: null,
                    definition: {} as never,
                },
                g
            ).definition.dice
        ).toBe(3);
    });

    it('dragons-breath grants a cone of the chosen type, +1d6 per slot level', () => {
        const types = ['acid', 'cold', 'fire', 'lightning', 'poison'];

        types.forEach((type, option) => {
            const g = grantsOf(
                cast('dragons-breath', 2, { castLevel: 3, option }),
                'a'
            )[0];

            expect(g.inline?.dice).toBe(4);
            expect(g.inline?.effects).toMatchObject([{ damageType: type }]);
            expect(g.inline?.targeting).toMatchObject({ shape: 'cone' });
        });
    });

    it('resistance offers the 11 damage types and each reduces only its own type', () => {
        const [choice] = effectsOf('resistance');

        expect(choice.kind).toBe('chooseOne');
        expect(choice.kind === 'chooseOne' && choice.options.length).toBe(11);

        const fireIdx =
            choice.kind === 'chooseOne'
                ? choice.options.findIndex(
                      (o) =>
                          o.kind === 'flag' &&
                          o.flag === 'damageReduction' &&
                          o.damageTypes?.[0] === 'fire'
                  )
                : -1;

        const ps = cast('resistance', 0, { option: fireIdx });

        const ally = ps.find(
            (p) => p.basicInfo.id === 'a'
        ) as BattleParticipant;

        const rng = () => 0.5;

        expect(
            applyResistance(ally, 10, 'fire', { rules: DEFAULT_RULES, rng })
                .finalDamage
        ).toBe(7);
        expect(
            applyResistance(ally, 10, 'cold', { rules: DEFAULT_RULES, rng })
                .finalDamage
        ).toBe(10);
    });
});
