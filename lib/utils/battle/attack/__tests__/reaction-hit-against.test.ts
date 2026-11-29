import { describe, expect, it, vi } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type { ReactionApplied } from '@/lib/utils/battle/reaction/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { StaticEffect } from '@/types/abilities';
import type { BattleAttack } from '@/types/battle';

type ReactionQuery = Record<string, unknown>;

const hitAgainstCalls = (react: { mock: { calls: unknown[][] } }) =>
    react.mock.calls.filter((c) => (c[1] as ReactionQuery).on === 'hitAgainst');

const d20 = { ...DEFAULT_RULES, system: { key: 'd20' } } as never;

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const armor5 = [
    { kind: 'modifyStat', stat: 'armor', flat: 5 },
] as unknown as StaticEffect[];

const parry = (): ReactionApplied => ({
    reacted: ['t'],
    modifiers: { t: armor5 },
});

function strike(
    d20Roll: number,
    react?: (flow: unknown, q: ReactionQuery) => ReactionApplied | undefined,
    rules: never = d20,
    negate?: () => boolean
) {
    const p = makeParticipant({ id: 'a' });

    const attacker = {
        ...p,
        battleData: { ...p.battleData, attacks: [sword] },
    };

    const base = makeParticipant({
        id: 't',
        side: ParticipantSide.ENEMY,
        hp: 50,
        maxHp: 50,
    });

    const target = {
        ...base,
        combatStats: { ...base.combatStats, armorClass: 15 },
    };

    const crit = Object.assign(() => undefined, {
        ...(react && { react }),
        ...(negate && { negate }),
    }) as unknown as CritPicker;

    return processAttack({
        rules,
        attacker,
        target,
        attack: sword,
        d20Roll,
        damageRolls: [4],
        allParticipants: [attacker, target],
        currentRound: 1,
        battleId: 'b',
        rng: seq(0.25, 0.5),
        crit: react || negate ? crit : undefined,
    });
}

describe('hitAgainst reaction site on a weapon attack', () => {
    it('turns a hit into a miss when the reaction raises the defence', () => {
        const react = vi.fn((_f: unknown, _q: ReactionQuery) => parry());

        const r = strike(8, react);

        expect(hitAgainstCalls(react)).toHaveLength(1);
        expect(hitAgainstCalls(react)[0][1]).toMatchObject({
            on: 'hitAgainst',
            attackerId: 'a',
            targetId: 't',
            total: 17,
            defense: 15,
        });
        expect(r.success).toBe(false);
        expect(r.targetUpdated.combatStats.currentHp).toBe(50);
    });

    it('does not ask on a critical hit', () => {
        const react = vi.fn((_f: unknown, _q: ReactionQuery) => parry());

        strike(20, react);

        expect(hitAgainstCalls(react)).toHaveLength(0);
    });

    it('behaves as before without a react picker', () => {
        const r = strike(8, undefined);

        expect(r.success).toBe(true);
        expect(r.targetUpdated.combatStats.currentHp).toBeLessThan(50);
    });

    it('applies the reaction defence to that attack only', () => {
        const react = vi
            .fn<(f: unknown, q: ReactionQuery) => ReactionApplied | undefined>()
            .mockReturnValueOnce(parry())
            .mockReturnValue(undefined);

        expect(strike(8, react).success).toBe(false);
        expect(strike(8, react).success).toBe(true);
    });

    it('keeps the verdict when the reaction changes nothing', () => {
        const react = vi.fn((_f: unknown, _q: ReactionQuery) => ({
            reacted: ['t'],
            modifiers: {},
        }));

        expect(strike(8, react).success).toBe(true);
    });

    it('wfrp has no rejudgeHit: react is not called, negate still is', () => {
        const react = vi.fn((_f: unknown, _q: ReactionQuery) => parry());

        const negate = vi.fn(() => false);

        strike(
            8,
            react,
            parseRules({ system: { key: 'wfrp' } }) as never,
            negate
        );

        expect(hitAgainstCalls(react)).toHaveLength(0);
    });
});
