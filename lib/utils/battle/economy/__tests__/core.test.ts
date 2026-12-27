import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    canPay,
    economyOf,
    spendOwnAction,
    turnUntouched,
} from '@/lib/utils/battle/economy/access';
import { coreEconomy } from '@/lib/utils/battle/economy/core';
import { freshActionFlags } from '@/lib/utils/battle/economy/flags';
import type { SpendKind } from '@/lib/utils/battle/economy/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const economy = economyOf(DEFAULT_RULES);

const slow = makeEffect('slow', {
    type: 'debuff',
    effects: [{ type: 'action_or_bonus', value: 100 }],
});

interface Setup {
    action?: boolean;
    bonus?: boolean;
    reaction?: boolean;
    pool?: number;
    slowed?: boolean;
    effects?: ActiveEffect[];
}

function me({
    action = false,
    bonus = false,
    reaction = false,
    pool,
    slowed = false,
    effects = [],
}: Setup = {}): BattleParticipant {
    const p = makeParticipant({ id: 'me' });

    return {
        ...p,
        actionFlags: {
            hasUsedAction: action,
            hasUsedBonusAction: bonus,
            hasUsedReaction: reaction,
            hasExtraTurn: false,
        },
        battleData: {
            ...p.battleData,
            activeEffects: slowed ? [slow, ...effects] : effects,
            ...(pool !== undefined && { pendingExtraActions: pool }),
        },
    };
}

const state = (p: BattleParticipant) => ({
    action: p.actionFlags.hasUsedAction,
    bonus: p.actionFlags.hasUsedBonusAction,
    reaction: p.actionFlags.hasUsedReaction,
    pool: p.battleData.pendingExtraActions,
});

const at = (
    action: boolean,
    bonus: boolean,
    pool: number | undefined,
    reaction = false
) => ({ action, bonus, reaction, pool });

describe('economyOf', () => {
    it('is one object for every ruleset', () => {
        expect(economy).toBe(coreEconomy);
        expect(economyOf({ ...DEFAULT_RULES })).toBe(coreEconomy);
    });
});

describe('spend', () => {
    // [used, pool, slowed, expected]
    const main = [
        [false, 0, false, at(true, false, 0)],
        [false, 1, false, at(false, false, 0)],
        [false, 2, false, at(false, false, 1)],
        [true, 0, false, at(true, false, 0)],
        [true, 1, false, at(false, false, 0)],
        [true, 2, false, at(false, false, 1)],
        [false, 0, true, at(true, true, 0)],
        [false, 1, true, at(false, true, 0)],
        [false, 2, true, at(false, true, 0)],
        [true, 0, true, at(true, true, 0)],
        [true, 1, true, at(false, true, 0)],
        [true, 2, true, at(false, true, 0)],
    ] as const;

    it.each(main)(
        'main: used=%s pool=%s slowed=%s',
        (action, pool, slowed, expected) => {
            const next = economy.spend(
                me({ action, pool, slowed }),
                { kind: 'main' },
                DEFAULT_RULES
            );

            expect(state(next)).toEqual(expected);
        }
    );

    const minor = [
        [false, 0, false, at(false, true, 0)],
        [false, 1, false, at(false, true, 1)],
        [false, 2, false, at(false, true, 2)],
        [true, 0, false, at(false, true, 0)],
        [true, 1, false, at(false, true, 1)],
        [true, 2, false, at(false, true, 2)],
        [false, 0, true, at(true, true, 0)],
        [false, 1, true, at(true, true, 0)],
        [false, 2, true, at(true, true, 0)],
        [true, 0, true, at(true, true, 0)],
        [true, 1, true, at(true, true, 0)],
        [true, 2, true, at(true, true, 0)],
    ] as const;

    it.each(minor)(
        'minor: used=%s pool=%s slowed=%s',
        (bonus, pool, slowed, expected) => {
            const next = economy.spend(
                me({ bonus, pool, slowed }),
                { kind: 'minor' },
                DEFAULT_RULES
            );

            expect(state(next)).toEqual(expected);
        }
    );

    it('reaction only raises its flag, slowed too', () => {
        const next = economy.spend(
            me({ pool: 2, slowed: true }),
            { kind: 'reaction' },
            DEFAULT_RULES
        );

        expect(state(next)).toEqual(at(false, false, 2, true));
    });

    it('an absent pool stays absent', () => {
        const next = economy.spend(me(), { kind: 'main' }, DEFAULT_RULES);

        expect(next.battleData).not.toHaveProperty('pendingExtraActions');
    });

    it.each([
        [false, 1, 3, 1],
        [false, 0, 3, 0],
        [false, 2, 1, 1],
    ])(
        'clamps restricted actions: used=%s pool=%s left=%s',
        (action, pool, left, expected) => {
            const p = me({ action, pool });

            p.battleData.restrictedActions = { only: ['attack1'], left };

            const next = economy.spend(p, { kind: 'main' }, DEFAULT_RULES);

            expect(next.battleData.restrictedActions).toEqual({
                only: ['attack1'],
                left: expected,
            });
        }
    );

    it('ignores amount and use', () => {
        const next = economy.spend(
            me({ pool: 2 }),
            { kind: 'main', use: 'attack', amount: 3 },
            DEFAULT_RULES
        );

        expect(state(next)).toEqual(at(false, false, 1));
    });
});

describe('blocker', () => {
    const kinds: SpendKind[] = ['main', 'minor', 'reaction'];

    it.each(kinds)('%s looks at its flag only', (kind) => {
        const spent = me({
            action: kind === 'main',
            bonus: kind === 'minor',
            reaction: kind === 'reaction',
            pool: 2,
        });

        expect(economy.blocker(spent, { kind }, DEFAULT_RULES)).toEqual({
            code: 'spent',
        });
        expect(canPay(spent, { kind }, DEFAULT_RULES)).toBe(false);
        expect(
            economy.blocker(me({ slowed: true }), { kind }, DEFAULT_RULES)
        ).toBeNull();
    });
});

describe('lose and restore', () => {
    it('lose raises the flags and keeps the pool', () => {
        expect(state(economy.lose(me({ pool: 2 }), ['main']))).toEqual(
            at(true, false, 2)
        );
        expect(state(economy.lose(me(), ['minor', 'reaction']))).toEqual(
            at(false, true, undefined, true)
        );
    });

    it.each([undefined, 0, 2])('lose all writes pool 0 over %s', (pool) => {
        const next = economy.lose(me({ pool }), ['main', 'minor'], {
            all: true,
        });

        expect(state(next)).toEqual(at(true, true, 0));
    });

    it('restore lowers only the named flags', () => {
        const p = me({ action: true, bonus: true, reaction: true, pool: 1 });

        expect(state(economy.restore(p, ['reaction']))).toEqual(
            at(true, true, 1)
        );
        expect(state(economy.restore(p, ['main', 'minor']))).toEqual(
            at(false, false, 1, true)
        );
    });
});

describe('expire and grant', () => {
    it('expire keeps the object without a pool', () => {
        const absent = me();

        const empty = me({ pool: 0 });

        expect(economy.expire(absent)).toBe(absent);
        expect(economy.expire(empty)).toBe(empty);
        expect(economy.expire(me({ pool: 2 })).battleData).toHaveProperty(
            'pendingExtraActions',
            0
        );
    });

    const grants = [
        [false, undefined, 1, at(false, false, 1)],
        [false, 1, 2, at(false, false, 3)],
        [true, undefined, 1, at(false, false, undefined)],
        [true, 1, 2, at(false, false, 2)],
    ] as const;

    it.each(grants)(
        'grant: used=%s pool=%s n=%s',
        (action, pool, n, expected) => {
            expect(state(economy.grant(me({ action, pool }), n))).toEqual(
                expected
            );
        }
    );

    it('grant of nothing keeps the object', () => {
        const p = me({ action: true });

        expect(economy.grant(p, 0)).toBe(p);
    });
});

describe('reset', () => {
    const used = { action: true, bonus: true, reaction: true };

    const reset = (
        p: BattleParticipant,
        lost: SpendKind[],
        extra: number,
        writePool?: boolean
    ) =>
        economy.reset(p, {
            rules: DEFAULT_RULES,
            lost,
            extra,
            writePool,
        });

    it('raises exactly the lost flags and sets the pool', () => {
        expect(state(reset(me(used), [], 2))).toEqual(at(false, false, 2));
        expect(state(reset(me(), ['main', 'reaction'], 0))).toEqual(
            at(true, false, undefined, true)
        );
        expect(state(reset(me({ pool: 2 }), ['minor'], 0))).toEqual(
            at(false, true, 0)
        );
    });

    it('tells an absent pool from a written 0', () => {
        expect(reset(me(), [], 0).battleData).not.toHaveProperty(
            'pendingExtraActions'
        );
        expect(reset(me(), [], 0, true).battleData).toHaveProperty(
            'pendingExtraActions',
            0
        );
    });

    it('keeps hasExtraTurn', () => {
        const p = me();

        p.actionFlags.hasExtraTurn = true;

        expect(reset(p, [], 0).actionFlags.hasExtraTurn).toBe(true);
    });
});

describe('left and untouched', () => {
    it.each([
        [false, undefined, 1, 1],
        [true, 0, 0, 1],
        [false, 2, 3, 3],
        [true, 2, 2, 2],
    ])('main: used=%s pool=%s', (action, pool, left, max) => {
        expect(economy.left(me({ action, pool }), DEFAULT_RULES)).toEqual([
            { kind: 'main', left, max },
            { kind: 'minor', left: 1, max: 1 },
            { kind: 'reaction', left: 1, max: 1 },
        ]);
    });

    it.each([
        [false, false, true],
        [true, false, false],
        [false, true, false],
    ])('action=%s bonus=%s', (action, bonus, expected) => {
        const p = me({ action, bonus, reaction: true, pool: 1 });

        expect(economy.untouched(p)).toBe(expected);
        expect(turnUntouched(p, DEFAULT_RULES)).toBe(expected);
    });
});

describe('own action states', () => {
    const readied = () =>
        me({ effects: [makeEffect('readied', { endsOn: ['ownAction'] })] });

    it('spendOwnAction ends them', () => {
        const next = spendOwnAction(
            readied(),
            { kind: 'main' },
            DEFAULT_RULES
        );

        expect(next.battleData.activeEffects).toEqual([]);
    });

    it('lose keeps them', () => {
        const next = economy.lose(readied(), ['main'], { all: true });

        expect(next.battleData.activeEffects).toHaveLength(1);
    });
});

describe('freshActionFlags', () => {
    it('is a new object with everything available', () => {
        expect(freshActionFlags()).toEqual({
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
            hasExtraTurn: false,
        });
        expect(freshActionFlags()).not.toBe(freshActionFlags());
    });
});
