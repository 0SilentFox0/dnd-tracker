import { describe, expect, it } from 'vitest';

import { moraleIn } from './value';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { diffParticipants } from '@/lib/utils/battle/store/diff-participants';
import { restoreParticipantsAt } from '@/lib/utils/battle/store/history';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import type {
    BattleSceneState,
    LoadedBattle,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { effectiveMorale } from '@/systems/morale/rules/effective-morale';
import { MORALE, MORALE_EXT } from '@/systems/morale/rules/participant-ext';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const place = { orderIndex: 0, isPending: false };

const withColumn = (
    stored: StoredParticipant,
    morale: number
): StoredParticipant => ({
    ...stored,
    columns: { ...stored.columns, morale },
});

const afterTurn = (p: BattleParticipant, rules = DEFAULT_RULES) => ({
    ...p,
    battleData: { ...p.battleData, ...resetTurnState(p, { rules }) },
});

describe('a row written before the value moved', () => {
    const row = withColumn(splitParticipant(createMockParticipant(), place), 1);

    it('the column is the value, and the first turn stores the whole entry', () => {
        expect(row.state.system).toBeUndefined();

        const p = joinParticipant(row, 'b1');

        expect(effectiveMorale(p, [p]).value).toBe(1);

        const stored = splitParticipant(afterTurn(p), place);

        expect(MORALE_EXT.read(stored.state.system)).toEqual({
            cap: 3,
            value: 1,
        });
        expect(stored.columns.morale).toBe(1);
        expect(stored.snapshotHash).toBe(row.snapshotHash);
    });

    it('a turn without a value stores nothing', () => {
        const p = joinParticipant(withColumn(row, 0), 'b1');

        expect(MORALE.of(afterTurn(p))).toBeUndefined();
    });
});

it('the build before this one wrote only the column: the column wins and the next write aligns the slot', () => {
    const own = MORALE.with(createMockParticipant(), { cap: 3, value: 2 });

    const p = joinParticipant(
        withColumn(splitParticipant(own, place), 1),
        'b1'
    );

    expect(moraleIn(p)).toBe(1);

    const stored = splitParticipant(p, place);

    expect(stored.columns.morale).toBe(1);
    expect(stored.state.system).toEqual({
        key: 'd20',
        data: { ext: { morale: { cap: 3, value: 1 } } },
    });
});

it('a wfrp participant gets no morale entry and keeps 0 in the column', () => {
    const base = createMockParticipant();

    const system = { key: 'wfrp', data: { sin: 1 } };

    const row = splitParticipant(
        { ...base, battleData: { ...base.battleData, system } },
        place
    );

    expect(row.columns.morale).toBe(0);

    const stored = splitParticipant(
        afterTurn(joinParticipant(row, 'b1'), WFRP_RULES),
        place
    );

    expect(JSON.stringify(stored.state.system)).not.toContain('morale');
    expect(stored.columns.morale).toBe(0);
});

describe('changeMorale in a battle', () => {
    const rally = resolved({
        trigger: { event: 'roundStart' },
        effects: [{ kind: 'changeMorale', delta: 1 }],
    });

    const change = (p: BattleParticipant) =>
        runAbilities(
            [p],
            { type: 'roundStart' },
            { rules: DEFAULT_RULES, round: 2, rng: seq(0) }
        ).participants[0];

    const hero = MORALE.with(makeParticipant({ id: 'h', abilities: [rally] }), {
        cap: 3,
        value: 1,
    });

    const before = splitParticipant(hero, place);

    const changed = change(joinParticipant(before, 'b1'));

    const after = splitParticipant(changed, place);

    it('writes the column and the slot, not the snapshot', () => {
        expect(moraleIn(changed)).toBe(2);
        expect(after.columns.morale).toBe(2);
        expect(after.state.system).toEqual({
            key: 'd20',
            data: { ext: { morale: { cap: 3, value: 2 } } },
        });
        expect(diffParticipants([before], [after]).updated).toEqual([
            expect.objectContaining({ snapshotChanged: false }),
        ]);
    });

    it.each([
        ['a snapshot of this build', before],
        [
            'a snapshot from before the move, with the column alone',
            { ...before, state: { ...before.state, system: undefined } },
        ],
    ])('a rollback to %s returns the old value', (_name, from) => {
        const scene = {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex: 0,
            version: 1,
            eventSeq: 0,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
        } as BattleSceneState;

        const restored = restoreParticipantsAt(
            [
                {
                    seq: 1,
                    state: buildSnapshotState(
                        scene,
                        [from],
                        diffParticipants([from], [after])
                    ),
                },
            ],
            {
                scene,
                participants: [changed],
                pending: [],
            } as unknown as LoadedBattle
        );

        expect(restored.participants.map(moraleIn)).toEqual([1]);
    });
});
