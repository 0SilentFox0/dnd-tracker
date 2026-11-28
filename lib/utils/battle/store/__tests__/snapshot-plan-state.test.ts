import { describe, expect, it } from 'vitest';

import { buildSnapshotState } from '../snapshot-state';

import { BattleStatus } from '@/lib/constants/battle';

const scene = {
    id: 'b1',
    round: 2,
    turnIndex: 1,
    status: BattleStatus.ACTIVE,
} as never;

const diff = { updated: [], removed: [], added: [] } as never;

describe('buildSnapshotState plan state', () => {
    it('stores the plan state from before the mutation', () => {
        const state = { fired: { t1: 1 }, pending: [] };

        expect(
            buildSnapshotState(scene, [], diff, null, {}, state).scene.planState
        ).toEqual(state);
    });

    it('omits planState without a plan', () => {
        expect(buildSnapshotState(scene, [], diff).scene).not.toHaveProperty(
            'planState'
        );
    });
});
