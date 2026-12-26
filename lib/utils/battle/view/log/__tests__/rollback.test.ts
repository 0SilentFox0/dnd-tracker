import { describe, expect, it } from 'vitest';

import {
    BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE,
    BATTLE_SNAPSHOTS_KEPT_WHILE_RUNNING,
} from '@/lib/constants/battle';
import { canRollbackEntry } from '@/lib/utils/battle/view/log/rollback';
import type { BattleScene } from '@/types/api';
import type { BattleAction } from '@/types/battle/actions';

const entry = (actionIndex: number, over: Partial<BattleAction> = {}) =>
    ({ actionIndex, isCancelled: false, ...over }) as BattleAction;

const mapUpdate = (actionIndex: number) =>
    entry(actionIndex, {
        log: [
            { message: 'battleLog.dm.mapUpdated', params: { version: 2 } },
        ],
    });

const battle = (
    status: BattleScene['status'],
    count: number,
    over: Partial<BattleScene> = {}
) =>
    ({
        status,
        battleLog: Array.from({ length: count }, (_, i) => entry(i + 1)),
        ...over,
    }) as BattleScene;

const offered = (b: BattleScene) =>
    b.battleLog.filter((e) => canRollbackEntry(b, e)).map((e) => e.actionIndex);

describe('canRollbackEntry', () => {
    it.each([
        ['active', BATTLE_SNAPSHOTS_KEPT_WHILE_RUNNING],
        ['completed', BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE],
    ] as const)('%s battle: the last %i entries', (status, kept) => {
        const indexes = offered(battle(status, kept + 5));

        expect(indexes).toHaveLength(kept);
        expect(indexes[0]).toBe(6);
    });

    it.each(['active', 'completed'] as const)(
        'a short %s battle: every entry',
        (status) => {
            expect(offered(battle(status, 5))).toHaveLength(5);
        }
    );

    it('cancelled entries are not offered, and the states they pushed out are not either', () => {
        const kept = BATTLE_SNAPSHOTS_KEPT_WHILE_RUNNING;

        const { battleLog } = battle('active', kept);

        // three actions were rolled back before the newest one
        const b = battle('active', 0, {
            battleLog: [...battleLog, entry(kept + 4)],
        });

        expect(offered(b)[0]).toBe(5);

        const cancelled = entry(kept + 1, { isCancelled: true });

        expect(
            canRollbackEntry({ ...b, battleLog: [cancelled] }, cancelled)
        ).toBe(false);
    });

    it('nothing up to a map update of a linked battle is offered: the server refuses to go across it', () => {
        const battleLog = [entry(1), entry(2), mapUpdate(3), entry(4)];

        const linked = battle('active', 0, {
            battleLog,
            mapRef: { mapId: 'm', version: 2 },
        });

        expect(offered(linked)).toEqual([4]);
        expect(offered({ ...linked, mapRef: undefined })).toEqual([1, 2, 3, 4]);
    });
});
