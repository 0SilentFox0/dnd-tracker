import { describe, expect, it, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type { ReactionApplied } from '@/lib/utils/battle/reaction/types';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { StaticEffect } from '@/types/abilities';

const d20 = { ...DEFAULT_RULES, system: { key: 'd20' } } as never;

const armor5 = [
    { kind: 'modifyStat', stat: 'armor', flat: 5 },
] as unknown as StaticEffect[];

const ray = (halfOnMiss: boolean): CastableSpell => ({
    id: 'sp',
    name: 'Ray',
    level: 0,
    groupId: 'chaos',
    definition: {
        dice: 4,
        cost: 'action',
        targeting: { kind: 'enemy', range: 60 },
        resolution: {
            kind: 'attack',
            ...(halfOnMiss && { halfOnMiss: true as const }),
        },
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
    },
});

function cast(
    roll: number,
    react: (
        flow: unknown,
        q: Record<string, unknown>
    ) => ReactionApplied | undefined,
    halfOnMiss = false
) {
    const p = makeParticipant({ id: 'c' });

    const caster = {
        ...p,
        spellcasting: { ...p.spellcasting, spellAttackBonus: 5 },
    };

    const base = makeParticipant({
        id: 'e1',
        side: ParticipantSide.ENEMY,
        hp: 200,
        maxHp: 200,
    });

    const enemy = {
        ...base,
        combatStats: { ...base.combatStats, armorClass: 15 },
    };

    const crit = Object.assign(() => undefined, {
        react,
    }) as unknown as CritPicker;

    const r = castSpell({
        caster,
        spell: ray(halfOnMiss),
        targetIds: ['e1'],
        allParticipants: [caster, enemy],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [4, 4, 4, 4],
        dice: { count: 4, sides: 4 },
        attackRolls: [{ participantId: 'e1', roll }],
        rng: seq(0.5),
        rules: d20,
        crit,
    });

    return {
        r,
        hp: r.allParticipantsUpdated.find((x) => x.basicInfo.id === 'e1')
            ?.combatStats.currentHp as number,
    };
}

describe('hitAgainst reaction site on a spell attack', () => {
    it('asks with spellAttack and turns the hit into a miss', () => {
        const react = vi.fn(
            (_f: unknown, _q: Record<string, unknown>): ReactionApplied => ({
                reacted: ['e1'],
                modifiers: { e1: armor5 },
            })
        );

        const { hp } = cast(12, react);

        expect(react).toHaveBeenCalledTimes(1);
        expect(react.mock.calls[0][1]).toMatchObject({
            on: 'hitAgainst',
            spellAttack: true,
            attackerId: 'c',
            targetId: 'e1',
            total: 17,
            defense: 15,
        });
        expect(hp).toBe(200);
    });

    it('a miss after the reaction deals half with halfOnMiss', () => {
        const react = vi.fn(
            (_f: unknown, _q: Record<string, unknown>): ReactionApplied => ({
                reacted: ['e1'],
                modifiers: { e1: armor5 },
            })
        );

        const full = cast(
            12,
            vi.fn((_f: unknown, _q: Record<string, unknown>) => undefined),
            true
        ).hp;

        const half = cast(12, react, true).hp;

        expect(half).toBeGreaterThan(full);
        expect(half).toBeLessThan(200);
    });

    it('does not ask on a natural 20', () => {
        const react = vi.fn(
            (_f: unknown, _q: Record<string, unknown>) => undefined
        );

        cast(20, react);

        expect(
            react.mock.calls.filter((c) => c[1].on === 'hitAgainst')
        ).toHaveLength(0);
    });
});
