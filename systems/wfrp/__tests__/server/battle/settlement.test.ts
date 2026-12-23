import { beforeEach, describe, expect, it } from 'vitest';

import { BattleStatus } from '@/lib/constants/battle';
import {
    completion,
    rolledBack,
    saveFrom,
    type SettlementWorld,
    settlementWorld,
    wasReset,
} from '@/lib/server/battles/store/__tests__/fixtures/settlement-world';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleMutationOutcome } from '@/lib/utils/battle/store/types';
import type { Ruleset } from '@/lib/utils/rules';
import {
    pendingOf,
    type WfrpPending,
    type WfrpPendingAilment,
} from '@/systems/wfrp/rules/magic/spell-state';
import { sessionUsedOf } from '@/systems/wfrp/rules/percentile/session-power';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

type Earned = { pending?: WfrpPending; sessionUsed?: string[] };

const festering: WfrpPendingAilment = { kind: 'festering', op: 'inflict' };

const disease: WfrpPendingAilment = { kind: 'disease', op: 'inflict' };

const hero = (earned: Earned): BattleParticipant => {
    const p = createMockParticipant();

    return withWfrpState(
        {
            ...p,
            basicInfo: {
                ...p.basicInfo,
                id: 'h',
                sourceId: 'ch',
                sourceType: 'character',
            },
        },
        earned
    );
};

const rulesWith = (persistResources: boolean): Ruleset => ({
    ...WFRP_RULES,
    outOfCombat: { ...WFRP_RULES.outOfCombat, persistResources },
});

describe.each([true, false])(
    'saveBattle: WFRP queue is settled once (persistResources: %s)',
    (persistResources) => {
        const rules = rulesWith(persistResources);

        let w: SettlementWorld;

        beforeEach(() => {
            w = settlementWorld();
        });

        const save = (
            from: BattleStatus,
            earned: Earned,
            outcome: Partial<BattleMutationOutcome>
        ) => saveFrom(w, { from, rules, participants: [hero(earned)], outcome });

        const complete = (earned: Earned) =>
            save(BattleStatus.ACTIVE, earned, completion('victory'));

        const rollback = (earned: Earned = {}) =>
            save(BattleStatus.COMPLETED, earned, rolledBack);

        const resources = () =>
            w.state.characters[0].resources as Record<string, unknown>;

        const queue = () => pendingOf(resources());

        const setQueue = (next: WfrpPending | undefined) => {
            const { wfrpPending: _old, ...rest } = resources();

            w.state.characters[0].resources = next
                ? { ...rest, wfrpPending: next }
                : rest;
        };

        const settleOnSheet = () => {
            const settled = queue();

            setQueue(undefined);

            return settled;
        };

        const earned: Earned = {
            pending: { corruption: 2, ailments: [festering] },
        };

        it('complete, roll back, complete again adds the queue once', async () => {
            setQueue({ corruption: 1, ailments: [disease] });

            await complete(earned);

            const once = queue();

            expect(once).toEqual({
                corruption: 3,
                ailments: [disease, festering],
            });

            await rollback(earned);

            expect(queue()).toEqual({ corruption: 1, ailments: [disease] });
            expect(w.state.settlement).toBeNull();

            await complete(earned);

            expect(queue()).toEqual(once);
            expect(
                w.state.characterLog.filter((l) => l.kind === 'battle_result')
            ).toHaveLength(persistResources ? 1 : 0);
        });

        it('a queue settled in between is not added again and never goes below zero', async () => {
            await complete(earned);

            expect(settleOnSheet()).toEqual(earned.pending);

            await rollback(earned);

            expect(queue()).toEqual({});

            await complete(earned);

            expect(queue()).toEqual({});

            await rollback(earned);
            await complete(earned);

            expect(queue()).toEqual({});
        });

        it('a rollback to before the start and a new start keep what was settled', async () => {
            await complete(earned);
            settleOnSheet();

            await save(BattleStatus.COMPLETED, {}, {
                scene: { status: BattleStatus.PREPARED, completedAt: null },
                history: { cancelFromSeq: 1 },
            });
            await save(BattleStatus.PREPARED, {}, {
                scene: { status: BattleStatus.ACTIVE },
                history: { clear: true },
            });
            await complete(earned);

            expect(queue()).toEqual({});
        });

        it('a partly settled queue gives back only the part that is left', async () => {
            await complete({ pending: { corruption: 5 } });
            setQueue({ corruption: 2 });

            await rollback();

            expect(queue()).toEqual({});

            await complete({ pending: { corruption: 5 } });

            expect(queue()).toEqual({ corruption: 2 });
        });

        it('a different second outcome ends with its own queue', async () => {
            await complete(earned);
            await rollback();
            await complete({
                pending: { corruption: -1, ailments: [disease] },
            });

            expect(queue()).toEqual({ corruption: -1, ailments: [disease] });
        });

        it('a bigger second outcome after settling adds only the difference', async () => {
            await complete(earned);
            settleOnSheet();
            await rollback();
            await complete({
                pending: { corruption: 5, ailments: [festering, disease] },
            });

            expect(queue()).toEqual({ corruption: 3, ailments: [disease] });
        });

        it('a smaller second outcome after settling adds nothing', async () => {
            await complete(earned);
            settleOnSheet();
            await rollback();
            await complete({ pending: { corruption: 1 } });

            expect(queue()).toEqual({});
        });

        it('a purge queued on the sheet before the battle survives the rollback', async () => {
            setQueue({ corruption: -3 });

            await complete({ pending: { corruption: 5 } });

            expect(queue()).toEqual({ corruption: 2 });

            await rollback();

            expect(queue()).toEqual({ corruption: -3 });
        });

        it('gives back only what the bounded queue really took', async () => {
            setQueue({ corruption: 98 });

            await complete({ pending: { corruption: 5 } });

            expect(queue()).toEqual({ corruption: 99 });

            await rollback();

            expect(queue()).toEqual({ corruption: 98 });
        });

        it('a rollback that completes the battle again in the same save settles anew', async () => {
            await complete(earned);
            await save(
                BattleStatus.COMPLETED,
                { pending: { corruption: 4 } },
                { ...completion('victory'), history: { cancelFromSeq: 5 } }
            );

            expect(queue()).toEqual({ corruption: 4 });
        });

        it('a reset keeps the queue, clears the record, and the next run adds its own', async () => {
            await complete(earned);
            await save(BattleStatus.COMPLETED, {}, wasReset);

            expect(queue()).toEqual(earned.pending);
            expect(w.state.settlement).toBeNull();

            await complete({ pending: { corruption: 3 } });

            expect(queue()).toEqual({ corruption: 5, ailments: [festering] });
        });

        it('a reset of a rolled back battle clears the record of the settled part', async () => {
            await complete(earned);
            settleOnSheet();
            await rollback();

            expect(w.state.settlement).not.toBeNull();

            await save(BattleStatus.ACTIVE, {}, wasReset);

            expect(w.state.settlement).toBeNull();
        });

        it('a hero missing from the second completion keeps the record', async () => {
            await complete(earned);
            settleOnSheet();
            await rollback();
            await saveFrom(w, {
                from: BattleStatus.ACTIVE,
                rules,
                participants: [],
                outcome: completion('victory'),
            });
            await rollback();
            await complete(earned);

            expect(queue()).toEqual({});
        });

        it.each([
            ['no record', null],
            ['a damaged record', { ch: { system: { wfrpPending: 'x' } } }],
            [
                'damaged parts',
                { ch: { system: { wfrpPending: { given: 7, kept: [1] } } } },
            ],
        ])('%s: the rollback leaves the queue alone', async (_, raw) => {
            await complete(earned);
            w.state.settlement = raw;
            await rollback();

            expect(queue()).toEqual(earned.pending);
        });

        it('a power spent only in the undone outcome is free again', async () => {
            await complete({ sessionUsed: ['a', 'b'] });

            expect(sessionUsedOf(resources())).toEqual(['a', 'b']);

            await rollback();

            expect(sessionUsedOf(resources())).toEqual([]);

            await complete({ sessionUsed: ['a'] });

            expect(sessionUsedOf(resources())).toEqual(['a']);
        });

        it('a power spent on the sheet stays spent', async () => {
            w = settlementWorld({ resources: { sessionUsed: { a: 1 } } });

            await complete({ sessionUsed: ['a', 'b'] });
            await rollback();

            expect(sessionUsedOf(resources())).toEqual(['a']);
        });

        it('a new session in between is not charged for the old use', async () => {
            await complete({ sessionUsed: ['a'] });
            w.state.characters[0].resources = {};
            await rollback();
            await complete({ sessionUsed: ['a'] });

            expect(sessionUsedOf(resources())).toEqual([]);
        });
    }
);
