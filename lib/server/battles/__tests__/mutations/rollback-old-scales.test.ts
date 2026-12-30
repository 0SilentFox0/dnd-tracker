import { describe, expect, it, vi } from 'vitest';

import { context, goblin, hero } from './fixtures';

import '@/lib/test/install-systems';
import {
    createRollbackMutation,
    rollbackSchema,
} from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { prepareSave } from '@/lib/server/battles/store/prepare-save';
import { oldPendingCheck } from '@/lib/test/courage';
import {
    BattleAccess,
    type PipelineDeps,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { diffParticipants } from '@/lib/utils/battle/store';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const stored = parseRules({ system: { key: 'homm', modules: ['morale'] } });

const rules = {
    ...stored,
    scales: {
        ...stored.scales,
        list: stored.scales.list.map((s) => ({
            ...s,
            visibleTo: 'dm' as const,
        })),
    },
};

const old = (p: BattleParticipant, value: number): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        system: { key: 'd20', data: { ext: { morale: { value, cap: 3 } } } },
    },
});

const base = context({ scene: { ...context().scene, eventSeq: 6 } });

const loaded = {
    ...base,
    meta: { ...base.meta, rules },
    participants: [hero, goblin],
    pending: [],
    isDM: true,
    isMember: true,
};

const rows = [old(hero, 2), old(goblin, -1)].map((p, i) =>
    splitParticipant(p, { orderIndex: i, isPending: false })
);

const snapshot = {
    seq: 4,
    state: buildSnapshotState(
        {
            ...loaded.scene,
            sceneState: oldPendingCheck('hero', { shouldSkipTurn: true }),
        },
        rows,
        diffParticipants(rows, rows)
    ),
};

// the snapshot's heavy half comes from the old rows, as for a participant the step changed
snapshot.state.changedSnapshots = Object.fromEntries(
    rows.map((r) => [r.columns.id, r.snapshot])
);

const mutate = createRollbackMutation(
    async () => [snapshot],
    async () => true
);

describe('a rollback to a state saved before the scales', () => {
    it('returns the scales and the rolled panic in today form', async () => {
        const out = await mutate(loaded, { actionIndex: 5 });

        const [back, foe] = out.participants;

        expect(back.battleData.scales?.courage).toMatchObject({ value: 2 });
        expect(back.battleData.forcedAction).toEqual({ action: 'halt' });
        expect(back.actionFlags.hasUsedAction).toBe(true);
        expect(foe.battleData.scales?.courage).toMatchObject({ value: -1 });
        expect(JSON.stringify(out.scene?.sceneState)).not.toContain('pending');
        expect(JSON.stringify(out.participants)).not.toContain('"morale":{');
    });

    it('sends a player nothing of a DM-only scale', async () => {
        const publish = vi.fn();

        const deps = {
            loadBattle: async () => loaded,
            saveBattle: async (
                before: Parameters<PipelineDeps['saveBattle']>[0],
                outcome: Parameters<PipelineDeps['saveBattle']>[1]
            ) => prepareSave(before, outcome).delta,
            publish,
            loadKnowledge: async () => ({}),
        } as unknown as PipelineDeps;

        await runGuardedBattleOperationCore(
            'dm',
            { actionIndex: 5 },
            undefined,
            {
                params: { id: 'c1', battleId: 'b1' },
                access: BattleAccess.DM,
                schema: rollbackSchema,
                operation: 'rollback',
                mutate,
            } as never,
            deps
        );

        const messages = publish.mock.calls[0][0] as { channel: string }[];

        const players = messages.filter((m) => !m.channel.includes('dm'));

        expect(players.length).toBeGreaterThan(0);

        const seen = JSON.stringify(players);

        // the hidden numbers and the old slot; the mechanic's definition is public
        expect(seen).not.toContain('"courage":{');
        expect(seen).not.toContain('"morale":{');
        expect(seen).not.toContain('"shownScales"');
    });
});
