import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { BattleParticipant } from '@/types/battle';

const rules = {
    ...DEFAULT_RULES,
    scales: {
        list: [
            ScaleSchema.parse({
                id: 'nerve',
                name: 'Nerve',
                enabled: true,
                color: SCALE_COLORS[0],
                appliesTo: 'all',
                min: -3,
                max: 3,
                start: 0,
                visibleTo: 'all',
                keep: 'battle',
                recovery: [],
                fear: false,
                thresholds: [],
            }),
        ],
    },
};

const rattled = (failure: AnyEffect[]) =>
    resolved(
        {
            trigger: { event: 'turnStart' },
            rolls: 'auto',
            effects: [
                {
                    kind: 'check',
                    scale: 'nerve',
                    dice: '1d10',
                    atLeast: 11,
                    success: [],
                    failure,
                } as AnyEffect,
            ],
        },
        { id: 'rattled' }
    );

/** Counts how often `checkResolved` reached the roller */
const counter = resolved(
    {
        trigger: {
            event: 'checkResolved',
            scale: 'nerve',
            result: 'any',
            whose: 'self',
        },
        effects: [{ kind: 'changeScale', scale: 'nerve', op: 'add', amount: 1 } as AnyEffect],
    },
    { id: 'counter' }
);

const scaled = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        scales: { nerve: { value: 0, min: -3, max: 3 } },
    },
});

const party = (failure: AnyEffect[]) => [
    placed('a', { side: ParticipantSide.ALLY, at: { x: 0, y: 0 }, hp: 1000 }),
    scaled(
        placed('b', {
            at: { x: 5, y: 5 },
            abilities: [rattled(failure), counter],
        })
    ),
    placed('c', { side: ParticipantSide.ALLY, at: { x: 6, y: 5 }, hp: 1000 }),
];

const advance = (participants: BattleParticipant[], turnIndex = 0) =>
    advanceTurn({
        rules,
        participants,
        pending: [],
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex,
            version: 1,
            eventSeq: 0,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
        },
        map: testMap(),
        rng: () => 0,
    });

const roller = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'b')!.battleData;

const forced = (action: 'halt' | 'attackRandom'): AnyEffect[] => [
    { kind: 'forcedAction', action, target: 'self' } as AnyEffect,
];

describe('checkResolved comes at the end of the turn of the check', () => {
    it.each(['halt', 'attackRandom'] as const)(
        'a turn the loop plays itself (%s) ends with it',
        (action) => {
            const r = advance(party(forced(action)));

            expect(r.scene.turnIndex).toBe(2);
            expect(roller(r.participants).scales?.nerve.value).toBe(1);
            expect(roller(r.participants).settledChecks).toBeUndefined();

            const next = advance(r.participants, r.scene.turnIndex!);

            expect(roller(next.participants).scales?.nerve.value).toBe(1);
        }
    );

    it('waits for End Turn on a turn somebody plays, and fires once', () => {
        const r = advance(party([]));

        expect(r.scene.turnIndex).toBe(1);
        expect(roller(r.participants).scales?.nerve.value).toBe(0);

        const next = advance(r.participants, 1);

        expect(roller(next.participants).scales?.nerve.value).toBe(1);

        const after = advance(next.participants, next.scene.turnIndex!);

        expect(roller(after.participants).scales?.nerve.value).toBe(1);
    });
});
