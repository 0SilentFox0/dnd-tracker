import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { loadBattle } from '@/lib/server/battles/store/load-battle';
import { prepareSave } from '@/lib/server/battles/store/prepare-save';
import { oldPendingCheck } from '@/lib/test/courage';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import type {
    BattleDb,
    LoadedBattle,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const [HERO] = JSON.parse(
    readFileSync(
        join(
            process.cwd(),
            'lib/utils/battle/store/__tests__/fixtures/e2-legacy/homm5-participants.json'
        ),
        'utf8'
    )
) as StoredParticipant[];

const RULES_JSON = JSON.stringify(
    parseRules({ system: { key: 'homm', modules: ['morale'] } })
);

let battles = 0;

/** An old row in memory: a save is applied to it the way the SQL does, the snapshot only when it changed */
interface OldBattle {
    state?: Partial<StoredParticipant['state']>;
    columns?: Partial<StoredParticipant['columns']>;
    morale?: number;
    status?: string;
    rules?: string;
}

function oldBattle(sceneState: unknown = null, over: OldBattle = {}) {
    const system = HERO.state.system;

    const row = {
        ...HERO.columns,
        ...over.columns,
        morale: over.morale ?? 3,
        battleId: 'b1',
        state: {
            ...HERO.state,
            system: {
                key: 'd20',
                data: {
                    ...(system?.data as object),
                    ext: { morale: { value: over.morale ?? 3, cap: 5 } },
                },
            },
            ...over.state,
        } as StoredParticipant['state'],
        snapshotHash: `old-${++battles}`,
    };

    const stored = { row, snapshot: HERO.snapshot, sceneState };

    const id = `scales-${battles}`;

    const db = {
        battleScene: {
            findFirst: async () => ({
                id,
                campaignId: 'c1',
                status: over.status ?? 'active',
                currentRound: 1,
                currentTurnIndex: 0,
                version: 1,
                eventSeq: 0,
                participants: [],
                systemState: stored.sceneState,
                battleParticipants: [stored.row],
                campaign: { friendlyFire: false, dmUserId: 'dm', members: [] },
                mapId: null,
                mapVersion: null,
                plan: null,
            }),
        },
        battleParticipant: {
            findMany: async () => [
                {
                    id: stored.row.id,
                    snapshot: stored.snapshot,
                    snapshotHash: stored.row.snapshotHash,
                },
            ],
        },
        $queryRaw: async () => [
            {
                hash: null,
                json: null,
                hasState: false,
                rulesHash: over.rules ?? RULES_JSON,
                rulesJson: over.rules ?? RULES_JSON,
            },
        ],
    } as unknown as BattleDb;

    const load = async (): Promise<LoadedBattle> =>
        (await loadBattle(db, {
            battleId: id,
            campaignId: 'c1',
            userId: 'dm',
        }))!;

    const save = (
        loaded: LoadedBattle,
        change: (p: BattleParticipant) => BattleParticipant = (p) => p
    ) => {
        const { writes, sceneState: next } = prepareSave(loaded, {
            participants: loaded.participants.map(change),
            pending: [],
            events: [],
        });

        for (const { next: p, snapshotChanged } of writes.updated) {
            stored.row = {
                ...stored.row,
                ...p.columns,
                state: p.state,
                ...(snapshotChanged && { snapshotHash: p.snapshotHash }),
            };

            if (snapshotChanged) stored.snapshot = p.snapshot;
        }

        if (next !== undefined) stored.sceneState = next;
    };

    return { load, save, stored };
}

const courageOf = (loaded: LoadedBattle) =>
    loaded.participants[0].battleData.scales?.courage;

describe('a battle upgraded on load, saved and loaded again', () => {
    it('keeps the number when the save changes hit points only', async () => {
        const battle = oldBattle();

        battle.save(await battle.load(), (p) => ({
            ...p,
            combatStats: {
                ...p.combatStats,
                currentHp: p.combatStats.currentHp - 1,
            },
        }));

        const again = await battle.load();

        expect(courageOf(again)).toEqual({ value: 3, min: -5, max: 5 });
        expect(again.stored).toBeUndefined();
    });

    it('applies a rolled panic once', async () => {
        const battle = oldBattle(
            oldPendingCheck(HERO.columns.id, { shouldSkipTurn: true })
        );

        battle.save(await battle.load());

        const again = await battle.load();

        expect(again.participants[0].battleData.settledChecks).toEqual([
            { scale: 'courage', result: 'fail' },
        ]);
        expect(JSON.stringify(battle.stored.sceneState)).not.toContain(
            'pending'
        );
        expect(again.stored).toBeUndefined();
    });
});

describe('what a delta says after the upgrade', () => {
    // no patch carries `settledChecks`
    it('takes the whole participant when a settled check fires', async () => {
        const battle = oldBattle(
            oldPendingCheck(HERO.columns.id, { shouldSkipTurn: true })
        );

        const loaded = await battle.load();

        const { delta } = prepareSave(loaded, {
            participants: loaded.participants.map((p) => ({
                ...p,
                battleData: { ...p.battleData, settledChecks: undefined },
            })),
            pending: [],
            events: [],
        });

        expect(delta.fullIds).toEqual([HERO.columns.id]);
    });
});

const checksOf = (loaded: LoadedBattle) =>
    loaded.participants[0].battleData.pendingChecks ?? [];

describe('a check nobody rolled before the update', () => {
    // the hero's stored effect adds 1 to the number, as the module counted it
    it('waits for the current participant under one id', async () => {
        const battle = oldBattle();

        const shown = await battle.load();

        expect(checksOf(shown)).toMatchObject([
            {
                abilityKey: expect.stringContaining('courage'),
                scale: 'courage',
                bonus: 4,
                round: 1,
            },
        ]);
        expect(checksOf(await battle.load())).toEqual(checksOf(shown));
    });

    it('is stored by the next save and not opened again', async () => {
        const battle = oldBattle();

        const shown = await battle.load();

        battle.save(shown);

        const again = await battle.load();

        expect(checksOf(again)).toEqual(checksOf(shown));
        expect(again.stored).toBeUndefined();

        battle.save(again, (p) => ({
            ...p,
            battleData: { ...p.battleData, pendingChecks: undefined },
        }));

        expect(checksOf(await battle.load())).toEqual([]);
    });

    it('is the panic one below zero', async () => {
        const battle = oldBattle(null, { morale: -2 });

        expect(checksOf(await battle.load())).toMatchObject([
            { abilityKey: expect.stringContaining('panic'), bonus: -1 },
        ]);
    });

    const scaleOff = parseRules({
        system: { key: 'homm', modules: ['morale'] },
        morale: { enabled: false, cap: 3 },
    });

    it.each<[string, OldBattle, unknown?]>([
        ['has acted', { columns: { hasUsedAction: true } }],
        ['used the bonus action', { columns: { hasUsedBonusAction: true } }],
        ['has moved', { state: { movementUsed: 5 } }],
        ['came back', { state: { returnedThisTurn: true } }],
        ['has a zero number', { morale: 0, state: { activeEffects: [] } }],
        ['has the scale off', { rules: JSON.stringify(scaleOff) }],
        ['is in a battle not active', { status: 'prepared' }],
        [
            'has rolled already',
            {},
            oldPendingCheck(HERO.columns.id, { hasExtraTurn: true }),
        ],
    ])('is not opened for one who %s', async (_, over, sceneState) => {
        const battle = oldBattle(sceneState ?? null, over);

        expect(checksOf(await battle.load())).toEqual([]);
    });

    it('is not opened in an extra turn', async () => {
        const battle = oldBattle();

        battle.stored.snapshot = {
            ...battle.stored.snapshot,
            battleData: {
                ...(battle.stored.snapshot.battleData as object),
                extraTurnActive: true,
            },
        };

        expect(checksOf(await battle.load())).toEqual([]);
    });

    it('is not opened in a battle started on the new build', async () => {
        const battle = oldBattle();

        battle.save(await battle.load(), (p) => ({
            ...p,
            battleData: { ...p.battleData, pendingChecks: undefined },
        }));

        const fresh = await battle.load();

        expect(fresh.participants[0].battleData.scales?.courage.value).toBe(3);
        expect(checksOf(fresh)).toEqual([]);
    });
});

describe('a rollback to a point before the update', () => {
    it('opens the check of that turn, not the one of a later turn', async () => {
        const battle = oldBattle();

        const then = buildSnapshotState(
            (await battle.load()).scene,
            [
                {
                    columns: { ...HERO.columns, morale: 3 },
                    state: battle.stored.row.state,
                    snapshot: HERO.snapshot,
                    snapshotHash: '',
                },
            ],
            { created: [], updated: [], removed: [] }
        );

        const loaded = await battle.load();

        const [later] = checksOf(loaded);

        const current: LoadedBattle = {
            ...loaded,
            participants: loaded.participants.map((p) => ({
                ...p,
                battleData: {
                    ...p.battleData,
                    pendingChecks: [{ ...later, round: 4, bonus: 9 }],
                },
            })),
        };

        const rollback = createRollbackMutation(
            async () => [{ seq: 1, state: then }],
            async () => true
        );

        const { participants } = await rollback(
            current as unknown as BattleMutationContext,
            { actionIndex: 1 }
        );

        expect(participants[0].battleData.pendingChecks).toMatchObject([
            { round: 1, bonus: 4 },
        ]);
    });
});
