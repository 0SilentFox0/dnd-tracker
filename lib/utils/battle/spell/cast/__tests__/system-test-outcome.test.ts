import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { testedResolutionOk } from '@/lib/utils/battle/spell/cast/steps/tested-resolution';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResistTestCtx } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

const resist = vi.hoisted(() => vi.fn());

vi.mock('@/lib/utils/rules/systems', async (orig) => {
    const actual = await orig<typeof import('@/lib/utils/rules/systems')>();

    return {
        ...actual,
        ruleSystemOf: (rules: Parameters<typeof actual.ruleSystemOf>[0]) => {
            const s = actual.ruleSystemOf(rules);

            return {
                ...s,
                magic: { ...s.magic, tested: { resistTest: resist } },
            };
        },
    };
});

const spellOf = (onPass: 'none' | 'half'): CastableSpell => ({
    id: 'sp',
    name: 'Test',
    level: 1,
    groupId: 'g',
    definition: {
        dice: 2,
        dieSides: 6,
        cost: 'action',
        targeting: { kind: 'enemy', maxTargets: 3 },
        resolution: { kind: 'systemTest', test: 'cool', onPass },
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
    } as unknown as CastableSpell['definition'],
});

const enemy = (id: string) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp: 30, maxHp: 30 });

const hp = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)!.combatStats.currentHp;

const cast = (onPass: 'none' | 'half', passes: Record<string, boolean>) => {
    resist.mockReset();

    resist.mockImplementation((ctx: ResistTestCtx) => ({
        passed: passes[ctx.target.basicInfo.id] ?? false,
        lines: [],
    }));

    const caster = makeParticipant({ id: 'c' });

    const targets = Object.keys(passes).map(enemy);

    return castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: spellOf(onPass),
        targetIds: Object.keys(passes),
        allParticipants: [caster, ...targets],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [5, 5],
        isDMCast: true,
        rng: seq(0.5),
    }).allParticipantsUpdated;
};

describe('systemTest resolution', () => {
    it('failed test takes the full damage', () => {
        expect(hp(cast('none', { e1: false }), 'e1')).toBe(20);
    });

    it('passed + none: no effect', () => {
        expect(hp(cast('none', { e1: true }), 'e1')).toBe(30);
    });

    it('passed + half: half damage', () => {
        expect(hp(cast('half', { e1: true }), 'e1')).toBe(25);
    });

    it('every target tests on its own', () => {
        const ps = cast('none', { e1: true, e2: false, e3: true });

        expect(resist).toHaveBeenCalledTimes(3);
        expect(hp(ps, 'e1')).toBe(30);
        expect(hp(ps, 'e2')).toBe(20);
        expect(hp(ps, 'e3')).toBe(30);
    });
});

describe('testedResolutionOk', () => {
    const tested = { resistTest: resist } as never;

    it('auto is always fine, systemTest needs resistTest', () => {
        expect(testedResolutionOk(undefined, 'auto')).toBe(true);
        expect(testedResolutionOk(tested, 'systemTest')).toBe(true);
        expect(testedResolutionOk({} as never, 'systemTest')).toBe(false);
        expect(testedResolutionOk(tested, 'save')).toBe(false);
    });
});
