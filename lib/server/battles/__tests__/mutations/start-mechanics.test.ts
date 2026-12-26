import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { createStartMutation } from '@/lib/server/battles/mutations/start/start-mutation';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const context = {
    scene: { id: 'b1', campaignId: 'c1', eventSeq: 0, round: 1, turnIndex: 0 },
    meta: { setup: [{}], map: null, rules: DEFAULT_RULES, plan: null },
} as unknown as BattleMutationContext;

const halted = (mechanicsTurnRound?: number): BattleParticipant => {
    const p = makeParticipant({ id: 'a' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            forcedAction: { action: 'halt' },
            mechanicsTurnRound,
        },
    } as BattleParticipant;
};

const start = (first: BattleParticipant) =>
    createStartMutation(async () => ({
        order: [first, makeParticipant({ id: 'b' })],
        reserve: [],
        triggerLogEntries: [],
    }))(context);

describe('start: a first turn taken by a mechanic', () => {
    it('passes to the next at once', async () => {
        const res = await start(halted(1));

        expect(res.scene).toMatchObject({ turnIndex: 1, round: 1 });
    });

    it('stays when no mechanic ran', async () => {
        const res = await start(halted());

        expect(res.scene).toMatchObject({ turnIndex: 0, round: 1 });
    });
});

describe('start: the order it builds', () => {
    it('a queued check keeps the turn with the first', async () => {
        const first = halted(1);

        const res = await start({
            ...first,
            battleData: {
                ...first.battleData,
                pendingChecks: [{ id: 'k' }],
            },
        } as unknown as BattleParticipant);

        expect(res.scene).toMatchObject({ turnIndex: 0 });
    });
});
