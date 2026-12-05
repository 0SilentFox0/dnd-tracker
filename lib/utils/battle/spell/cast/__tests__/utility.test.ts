import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const spellOf = (
    over: Partial<CastableSpell['definition']> = {},
    level = 1
): CastableSpell => ({
    id: 'sp',
    name: 'Find Items',
    level,
    groupId: 'g',
    definition: {
        executionMode: 'utility',
        dice: 2,
        cost: 'action',
        concentration: true,
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    } as unknown as CastableSpell['definition'],
});

const target = makeParticipant({
    id: 'e',
    side: ParticipantSide.ENEMY,
    hp: 30,
    maxHp: 30,
});

const casterWith = (
    slots: Record<string, { max: number; current: number }>
) => {
    const base = makeParticipant({ id: 'c' });

    return {
        ...base,
        spellcasting: { ...base.spellcasting, spellSlots: slots },
    };
};

const cast = (
    spell: CastableSpell,
    slots = { '1': { max: 2, current: 2 } }
) => {
    const caster = casterWith(slots);

    return castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: ['e'],
        slotKey: String(spell.level),
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [5, 5],
        rng: seq(0.5),
    });
};

describe('utility spell cast', () => {
    it('spends a slot and the action, touches no targets, no concentration', () => {
        const r = cast(spellOf());

        expect(r.success).toBe(true);
        expect(r.casterUpdated.spellcasting.spellSlots['1'].current).toBe(1);
        expect(r.casterUpdated.actionFlags.hasUsedAction).toBe(true);
        expect(r.concentration).toBeUndefined();
        expect(
            r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')
        ).toEqual(target);
        expect(JSON.stringify(r.battleAction)).toContain(
            'abilityText.log.utilityCast'
        );
        expect(JSON.stringify(r.battleAction)).not.toContain(
            'battleActions.spell.cast'
        );
        expect(r.casterUpdated.battleData.activeEffects).toHaveLength(0);
    });

    it('uses the bonus action for a bonusAction cost', () => {
        const r = cast(spellOf({ cost: 'bonusAction' }));

        expect(r.casterUpdated.actionFlags.hasUsedBonusAction).toBe(true);
        expect(r.casterUpdated.actionFlags.hasUsedAction).toBeFalsy();
    });

    it('a cantrip spends no slot', () => {
        const r = cast(spellOf({}, 0));

        expect(r.success).toBe(true);
        expect(r.casterUpdated.spellcasting.spellSlots['1'].current).toBe(2);
    });

    it('refuses when no slot is left', () => {
        const r = cast(spellOf(), { '1': { max: 2, current: 0 } });

        expect(r.success).toBe(false);
        expect(JSON.stringify(r.battleAction)).toContain(
            'battleActions.spell.noSlots'
        );
    });

    it('manual is still refused', () => {
        const r = cast(spellOf({ executionMode: 'manual' }));

        expect(r.success).toBe(false);
        expect(r.casterUpdated.actionFlags.hasUsedAction).toBeFalsy();
    });
});

describe('utility spell with a sheetEffect', () => {
    const sheetSpell = (unit: 'minute' | 'day', amount: number) =>
        spellOf({
            effects: [{ kind: 'sheetEffect', duration: { amount, unit } }],
        } as never);

    it('puts a timed effect on the caster only', () => {
        const r = cast(sheetSpell('minute', 3));

        const effect = r.casterUpdated.battleData.activeEffects[0];

        expect(effect.abilityKey).toBe('sheet:sp');
        expect(effect.duration).toBe(30);
        expect(
            r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'c')
                ?.battleData.activeEffects
        ).toHaveLength(1);
        expect(
            r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')
        ).toEqual(target);
    });

    it('caps the duration at a day', () => {
        const r = cast(sheetSpell('day', 5));

        expect(r.casterUpdated.battleData.activeEffects[0].duration).toBe(
            14400
        );
    });

    it('a formula in rounds is counted from the caster', () => {
        const r = cast(
            spellOf({
                effects: [
                    {
                        kind: 'sheetEffect',
                        duration: {
                            amount: { formula: '2+hero_level' },
                            unit: 'round',
                        },
                    },
                ],
            } as never)
        );

        expect(r.casterUpdated.battleData.activeEffects[0].duration).toBe(3);
    });

    it('carries a static system modifier onto the effect', () => {
        const mod = { kind: 'wfrpTestMod', test: 'animal-care', sl: 2 };

        const r = cast(
            spellOf({
                effects: [
                    {
                        kind: 'sheetEffect',
                        duration: { amount: 1, unit: 'minute' },
                        modifiers: [mod],
                    },
                ],
            } as never)
        );

        expect(
            r.casterUpdated.battleData.activeEffects[0].abilityEffects
        ).toEqual([mod]);
    });

    it('adds nothing when the cast is refused', () => {
        const r = cast(sheetSpell('minute', 3), {
            '1': { max: 2, current: 0 },
        });

        expect(r.casterUpdated.battleData.activeEffects).toHaveLength(0);
    });
});

describe('utility spell in a tested system', () => {
    const wfrpCaster = (() => {
        const p = makeParticipant({ id: 'c' });

        const characteristics = {
            ...DEFAULT_CHARACTERISTICS,
            base: { ...DEFAULT_CHARACTERISTICS.base, int: 40 },
            skillAdvances: { 'language:magick': 10 },
        };

        return withWfrpState(
            {
                ...p,
                abilities: {
                    ...p.abilities,
                    ...wfrpAbilitiesOf(characteristics),
                },
            },
            {}
        );
    })();

    const wfrpCast = (roll: number) =>
        castSpell({
            rules: WFRP_RULES,
            caster: wfrpCaster,
            spell: spellOf({
                casting: { magic: { cn: 2, kind: 'arcane', overcast: null } },
            } as never),
            targetIds: [],
            allParticipants: [wfrpCaster, target],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
            castTest: { roll },
        });

    it('a passed test casts without concentration', () => {
        const r = wfrpCast(30);

        expect(r.fizzled).toBeUndefined();
        expect(r.concentration).toBeUndefined();
    });

    it('a failed test fizzles like any cast', () => {
        const r = wfrpCast(60);

        expect(r.fizzled).toBe(true);
        expect(JSON.stringify(r.battleAction)).toContain(
            'battleActions.spell.fizzled'
        );
    });
});

describe('utility spell with battle-map effects', () => {
    const castHeld = (effects: unknown[]) => {
        const caster = casterWith({ '1': { max: 2, current: 2 } });

        return castSpell({
            rules: {
                ...DEFAULT_RULES,
                concentration: { enabled: true, dcCap: null },
            },
            caster,
            spell: spellOf({ effects: effects as never }),
            targetIds: [],
            slotKey: '1',
            allParticipants: [caster],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
        });
    };

    it('keeps concentration when the spell has a battle-map effect', () => {
        const r = castHeld([{ kind: 'remoteSensor', rounds: 10, at: 'aim' }]);

        expect(r.success).toBe(true);
        expect(r.concentration).toBeDefined();
    });

    it('still drops concentration without a battle-map effect', () => {
        expect(castHeld([]).concentration).toBeUndefined();
    });
});
