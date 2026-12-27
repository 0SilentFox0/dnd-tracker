import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { diffParticipants } from '@/lib/utils/battle/store/diff-participants';
import { restoreParticipantsAt } from '@/lib/utils/battle/store/history';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import type {
    BattleSceneState,
    LoadedBattle,
} from '@/lib/utils/battle/store/types';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const scene: BattleSceneState = {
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
};

const meta = {
    name: 'Бій',
    description: null,
    setup: [],
    friendlyFire: false,
    rules: DEFAULT_RULES,
    critChoiceByDm: false,
    map: null,
    createdAt: new Date(),
};

const hero = createMockParticipant({
    basicInfo: {
        ...createMockParticipant().basicInfo,
        id: 'hero',
        battleId: 'b1',
    },
});

const at = (i: number) => ({ orderIndex: i, isPending: false });

describe('restoreParticipantsAt', () => {
    it('повертає HP і бафф AC, змінені двома наступними діями', () => {
        const s0 = [splitParticipant(hero, at(0))];

        const hurt = {
            ...hero,
            combatStats: { ...hero.combatStats, currentHp: 5 },
        };

        const s1 = [splitParticipant(hurt, at(0))];

        const buffed = {
            ...hurt,
            combatStats: { ...hurt.combatStats, armorClass: 30 },
        };

        const s2 = [splitParticipant(buffed, at(0))];

        const snapshots = [
            {
                seq: 1,
                state: buildSnapshotState(scene, s0, diffParticipants(s0, s1)),
            },
            {
                seq: 2,
                state: buildSnapshotState(
                    { ...scene, eventSeq: 1 },
                    s1,
                    diffParticipants(s1, s2)
                ),
            },
        ];

        const current: LoadedBattle = {
            scene: { ...scene, eventSeq: 2 },
            meta,
            participants: [buffed],
            pending: [],
            isDM: true,
        };

        const restored = restoreParticipantsAt(snapshots, current);

        expect(restored.participants).toEqual([hero]);
    });

    it('повертає учасника, видаленого пізніше, і прибирає доданого пізніше', () => {
        const goblin = createMockParticipant({
            basicInfo: { ...hero.basicInfo, id: 'gob', controlledBy: 'dm' },
        });

        const wolf = createMockParticipant({
            basicInfo: { ...hero.basicInfo, id: 'wolf' },
        });

        const s0 = [
            splitParticipant(hero, at(0)),
            splitParticipant(goblin, at(1)),
        ];

        const s1 = [
            splitParticipant(hero, at(0)),
            splitParticipant(wolf, at(1)),
        ];

        const snapshots = [
            {
                seq: 1,
                state: buildSnapshotState(scene, s0, diffParticipants(s0, s1)),
            },
        ];

        const current: LoadedBattle = {
            scene,
            meta,
            participants: [hero, wolf],
            pending: [],
            isDM: true,
        };

        expect(
            restoreParticipantsAt(snapshots, current).participants.map(
                (p) => p.basicInfo.id
            )
        ).toEqual(['hero', 'gob']);
    });
});

describe('the turn-flow fields of a later state', () => {
    const later = {
        pendingChecks: [
            {
                id: 'c',
                ownerId: 'hero',
                abilityKey: 'a',
                effectIndex: 0,
                event: { type: 'turnStart' as const, actorId: 'hero' },
                round: 2,
                depth: 0,
                dice: '1d10',
                bonus: -1,
                atLeast: 1,
            },
        ],
        settledChecks: [{ scale: 'courage', result: 'fail' as const }],
        turnResume: 'advance' as const,
        turnPausedAt: 2,
        extraTurnRound: 2,
        mechanicsTurnRound: 2,
        regenRound: 2,
        strikeBacks: 1,
        lastCheck: {
            id: 'c',
            rollerId: 'hero',
            ownerId: 'hero',
            abilityKey: 'a',
            roll: 1,
            bonus: 0,
            total: 1,
            atLeast: 1,
            success: true,
            round: 2,
        },
    };

    const marked = {
        ...hero,
        battleData: { ...hero.battleData, ...later },
    };

    const restore = (then: typeof hero, now: typeof hero) => {
        const stored = splitParticipant(then, at(0));

        return restoreParticipantsAt(
            [
                {
                    seq: 1,
                    state: buildSnapshotState(scene, [stored], {
                        created: [],
                        updated: [],
                        removed: [],
                    }),
                },
            ],
            { scene, meta, participants: [now], pending: [], isDM: true }
        ).participants[0].battleData;
    };

    it.each(Object.keys(later))('%s was not there in an older row', (key) => {
        expect(restore(hero, marked)).not.toHaveProperty(key);
    });

    it('are those of the row when it had them', () => {
        expect(restore(marked, hero)).toMatchObject(later);
    });

    it('do not move the snapshot hash', () => {
        expect(splitParticipant(marked, at(0)).snapshotHash).toBe(
            splitParticipant(hero, at(0)).snapshotHash
        );
    });
});
