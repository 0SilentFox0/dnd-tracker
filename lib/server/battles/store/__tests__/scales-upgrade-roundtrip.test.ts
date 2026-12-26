import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { loadBattle } from '@/lib/server/battles/store/load-battle';
import { prepareSave } from '@/lib/server/battles/store/prepare-save';
import type {
    BattleDb,
    LoadedBattle,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import { parseRules } from '@/lib/utils/rules/schema';
import { pendingSlot } from '@/systems/morale/__tests__/pending';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/utils/rules/scales/ready/switch', () => ({
    TAKEN_OVER: ['courage'],
}));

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
function oldBattle(sceneState: unknown = null) {
    const system = HERO.state.system;

    const row = {
        ...HERO.columns,
        morale: 3,
        battleId: 'b1',
        state: {
            ...HERO.state,
            system: {
                key: 'd20',
                data: {
                    ...(system?.data as object),
                    ext: { morale: { value: 3, cap: 5 } },
                },
            },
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
                status: 'active',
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
                rulesHash: RULES_JSON,
                rulesJson: RULES_JSON,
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
            pendingSlot({
                participantId: HERO.columns.id,
                d10Roll: 9,
                moraleResult: {
                    hasExtraTurn: false,
                    shouldSkipTurn: true,
                    moralePositive: false,
                    message: '',
                },
            })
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
