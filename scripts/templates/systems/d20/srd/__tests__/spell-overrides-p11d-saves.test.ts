import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
    SpellResolutionSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const effectsOf = (slug: string) =>
    (get(slug)?.spellEffects ?? []) as SpellEffect[];

const dmg: SpellEffect = {
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType: 'necrotic',
};

const caster = (): BattleParticipant => {
    const base = makeParticipant({ id: 'c' });

    return {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: {
                '2': { max: 2, current: 2 },
                '4': { max: 1, current: 1 },
                '5': { max: 1, current: 1 },
            },
        },
    };
};

const cast = (
    slug: string,
    level: number,
    target: BattleParticipant,
    roll: number
) => {
    const c = caster();

    const spell: CastableSpell = {
        id: slug,
        name: slug,
        level,
        groupId: null,
        definition: {
            dice: 6,
            dieSides: 6,
            cost: 'action',
            targeting: get(slug).targeting ?? { kind: 'enemy' },
            resolution: get(slug).resolution ?? { kind: 'auto' },
            effects: effectsOf(slug).length ? effectsOf(slug) : [dmg],
            raceModifiers: [],
        } as CastableSpell['definition'],
    };

    const ids = [target.basicInfo.id];

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: ids,
        allParticipants: target.basicInfo.id === 'c' ? [c] : [c, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [6, 6, 6, 6, 6, 6, 6, 6],
        saveRolls: [{ participantId: target.basicInfo.id, roll }],
        rng: seq(0.5),
        castLevel: level,
        slotKey: String(level),
    });

    return r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === target.basicInfo.id
    )!;
};

const hostile = (
    id: string,
    over: Partial<BattleParticipant['abilities']> = {}
) => {
    const p = makeParticipant({
        id,
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    return {
        ...p,
        abilities: { ...p.abilities, ...over },
    } as BattleParticipant;
};

const effectNames = (p: BattleParticipant) =>
    p.battleData.activeEffects.flatMap((e) => e.effects.map((m) => m.type));

describe('p11d save-ext data', () => {
    it('rows satisfy the schema', () => {
        for (const slug of [
            'contact-other-plane',
            'blight',
            'levitate',
            'protection-from-poison',
        ]) {
            if (get(slug).resolution)
                expect(
                    SpellResolutionSchema.safeParse(get(slug).resolution)
                        .success,
                    slug
                ).toBe(true);

            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
        }
    });

    it('contact-other-plane: fixed DC 15 Int against the caster, a fail hurts and incapacitates', () => {
        expect(get('contact-other-plane').resolution).toMatchObject({
            dc: 15,
            ability: 'intelligence',
        });

        const failed = cast('contact-other-plane', 5, caster(), 14);

        expect(failed.combatStats.currentHp).toBeLessThan(20);
        expect(effectNames(failed)).toContain('incapacitated');

        const passed = cast('contact-other-plane', 5, caster(), 15);

        expect(passed.combatStats.currentHp).toBe(20);
        expect(effectNames(passed)).not.toContain('incapacitated');
    });

    it('blight: a Plant fails without a roll, a humanoid still saves', () => {
        const plant = cast(
            'blight',
            4,
            hostile('e', { creatureType: 'plant' }),
            20
        );

        const man = cast(
            'blight',
            4,
            hostile('e', { creatureType: 'humanoid' }),
            20
        );

        expect(plant.combatStats.currentHp).toBeLessThan(
            man.combatStats.currentHp
        );
    });

    it('levitate: no save for an ally, a Con save for an enemy, which also roots it', () => {
        const ally = makeParticipant({ id: 'a' });

        const levitating = (p: BattleParticipant) =>
            p.battleData.activeEffects.some((e) =>
                e.abilityKey?.includes('levitate')
            );

        expect(levitating(cast('levitate', 2, ally, 20))).toBe(true);

        const saved = cast('levitate', 2, hostile('e'), 20);

        expect(levitating(saved)).toBe(false);

        const held = cast('levitate', 2, hostile('e'), 1);

        expect(levitating(held)).toBe(true);
        expect(effectNames(held)).toContain('immobilized');
    });

    it('protection-from-poison cleanses poisoned and gives advantage only against poisoning', () => {
        const fx = effectsOf('protection-from-poison');

        expect(fx[0]).toMatchObject({
            kind: 'cleanse',
            conditions: ['poisoned'],
        });
        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'flag',
                flag: 'saveAdvantage',
                vsConditions: ['poisoned'],
            })
        );
        expect(fx).toContainEqual(
            expect.objectContaining({
                flag: 'resistance',
                damageType: 'poison',
            })
        );
    });
});
