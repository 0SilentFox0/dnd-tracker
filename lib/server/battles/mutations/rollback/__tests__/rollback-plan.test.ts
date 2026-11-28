import { describe, expect, it } from 'vitest';

import { createRollbackMutation } from '../rollback-mutation';

import { BattleStatus } from '@/lib/constants/battle';
import type { SnapshotState } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattlePlan, PlanTrigger } from '@/types/battle-plan';

const trig = (id: string): PlanTrigger => ({
    id,
    label: id,
    mode: 'ask',
    repeat: false,
    enabled: true,
    when: { type: 'roundStart', round: 2 },
    conditions: [],
    actions: [{ type: 'weather', weather: 'rain' }],
});

const item = (triggerId: string) => ({
    id: `i-${triggerId}`,
    triggerId,
    firedAt: { round: 1, seq: 1 },
});

const snapshot = (planState?: BattlePlan['state']): SnapshotState => ({
    scene: {
        round: 1,
        turnIndex: 0,
        status: BattleStatus.ACTIVE,
        ...(planState && { planState }),
    },
    participants: [],
});

const ctx = (plan: BattlePlan | null | undefined) =>
    ({
        scene: { id: 'b1' },
        meta: {
            rules: DEFAULT_RULES,
            map: null,
            mapRef: null,
            mapState: null,
            plan,
        },
        participants: [],
        pending: [],
    }) as never;

const run = (plan: BattlePlan | null | undefined, state?: SnapshotState) =>
    createRollbackMutation(
        async () => [{ seq: 3, state: state ?? snapshot() }],
        async () => true
    )(ctx(plan), { actionIndex: 3 });

describe('rollback restores plan state', () => {
    it('brings back fired and pending, keeps triggers added after the snapshot', async () => {
        const plan: BattlePlan = {
            triggers: [trig('t1'), trig('t2')],
            state: { fired: { t1: 2, t2: 1 }, pending: [item('t2')] },
        };

        const out = await run(
            plan,
            snapshot({ fired: { t1: 1 }, pending: [item('t1')] })
        );

        expect(out.scene?.plan?.triggers).toEqual(plan.triggers);
        expect(out.scene?.plan?.state).toEqual({
            fired: { t1: 1 },
            pending: [item('t1')],
        });
    });

    it('drops state of triggers that no longer exist', async () => {
        const plan: BattlePlan = {
            triggers: [trig('t1')],
            state: { fired: {}, pending: [] },
        };

        const out = await run(
            plan,
            snapshot({ fired: { t1: 1, gone: 3 }, pending: [item('gone')] })
        );

        expect(out.scene?.plan?.state).toEqual({
            fired: { t1: 1 },
            pending: [],
        });
    });

    it('a snapshot without plan state resets it; no plan means no patch', async () => {
        const plan: BattlePlan = {
            triggers: [trig('t1')],
            state: { fired: { t1: 1 }, pending: [item('t1')] },
        };

        expect((await run(plan)).scene?.plan?.state).toEqual({
            fired: {},
            pending: [],
        });
        expect((await run(null)).scene).not.toHaveProperty('plan');
    });
});
