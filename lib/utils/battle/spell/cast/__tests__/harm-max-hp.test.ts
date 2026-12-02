import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const harm = (extra: Partial<Extract<Effect, { kind: 'maxHpBoost' }>> = {}) =>
    [
        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'necrotic' },
        {
            kind: 'maxHpBoost',
            reduce: true,
            fromDamageDealt: true,
            amount: { percentOf: 'eventDamage', value: 100 },
            ...extra,
        },
    ] as Effect[];

const spellOf = (effects: Effect[]): CastableSpell => ({
    id: 'sp',
    name: 'Harm',
    level: 1,
    groupId: 'necromancy',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'save', ability: 'constitution', onSuccess: 'none' },
        effects,
        raceModifiers: [],
    } as CastableSpell['definition'],
});

const cast = (effects: Effect[], target: BattleParticipant, save = 1) => {
    const base = makeParticipant({ id: 'c' });

    const caster = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: spellOf(effects),
        targetIds: [target.basicInfo.id],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        saveRolls: [{ participantId: target.basicInfo.id, roll: save }],
        grant: { spellId: 'sp', dc: 15, via: 'slotOrGrant' },
        rng: seq(0.5),
    });

    return r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === target.basicInfo.id
    )!;
};

const victim = (hp = 20, maxHp = 20) =>
    makeParticipant({ id: 'v', side: ParticipantSide.ENEMY, hp, maxHp });

describe('Harm: max HP reduced by the damage dealt', () => {
    it('cuts max HP by the actual damage and keeps current within max', () => {
        const after = cast(harm(), victim());

        expect(after.combatStats.maxHp).toBe(14);
        expect(after.combatStats.currentHp).toBe(14);
        expect(
            after.battleData.activeEffects.find((e) => e.maxHpReduced)
                ?.maxHpReduced
        ).toBe(6);
    });

    it('a successful save deals nothing and leaves max HP alone', () => {
        const after = cast(harm(), victim(), 20);

        expect(after.combatStats.maxHp).toBe(20);
        expect(after.battleData.activeEffects).toHaveLength(0);
    });

    it('never reduces max HP below 1', () => {
        const after = cast(harm(), victim(3, 3));

        expect(after.combatStats.maxHp).toBe(1);
        expect(after.combatStats.currentHp).toBeLessThanOrEqual(1);
    });

    it('half of the damage with value 50 (Soul Draw)', () => {
        const after = cast(
            harm({ amount: { percentOf: 'eventDamage', value: 50 } }),
            victim()
        );

        expect(after.combatStats.maxHp).toBe(17);
    });
});
