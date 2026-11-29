import { describe, expect, it, vi } from 'vitest';

import { type ActionFlow, applyFlowDamage } from '../action-flow';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

function run(opts: { depth?: number; actorId: string | null; amount: number }) {
    const base = createMockParticipant();

    const before = {
        ...base,
        combatStats: { ...base.combatStats, currentHp: 30, maxHp: 30 },
    };

    const after = {
        ...before,
        combatStats: { ...before.combatStats, currentHp: 30 - opts.amount },
    };

    const react = vi.fn((_f: unknown, _q: unknown) => undefined);

    const flow: ActionFlow = {
        ps: [after],
        messages: [],
        summons: [],
        ctx: {
            round: 1,
            rng: () => 0.5,
            rules: { ...DEFAULT_RULES, system: { key: 'd20' } } as never,
            depth: opts.depth,
            crit: Object.assign(() => undefined, {
                react,
            }) as unknown as CritPicker,
        },
    };

    applyFlowDamage(
        flow,
        before,
        opts.amount,
        undefined,
        undefined,
        'fire',
        opts.actorId
    );

    return { react, id: before.basicInfo.id };
}

describe('damageTaken reaction site', () => {
    it('asks with the actual HP lost at depth 0', () => {
        const { react, id } = run({ actorId: 'foe', amount: 7 });

        expect(react).toHaveBeenCalledTimes(1);
        expect(react.mock.calls[0][1]).toEqual({
            on: 'damageTaken',
            attackerId: 'foe',
            targetId: id,
            damage: 7,
        });
    });

    it('does not ask in a nested run', () => {
        expect(
            run({ depth: 1, actorId: 'foe', amount: 7 }).react
        ).not.toHaveBeenCalled();
    });

    it('does not ask without an actor', () => {
        expect(run({ actorId: null, amount: 7 }).react).not.toHaveBeenCalled();
    });

    it('does not ask for zero damage', () => {
        expect(run({ actorId: 'foe', amount: 0 }).react).not.toHaveBeenCalled();
    });
});
