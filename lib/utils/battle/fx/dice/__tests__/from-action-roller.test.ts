import { describe, expect, it } from 'vitest';

import { diceThrowsOf } from '@/lib/utils/battle/fx/dice';
import type { BattleAction } from '@/types/battle-actions';

const d = (value: number) => [{ sides: 20 as const, value }];

const action = {
    id: 'e1',
    battleId: 'b',
    round: 1,
    actionIndex: 1,
    timestamp: new Date(0),
    actorId: 'a',
    actorName: 'A',
    actorSide: 'ally',
    actionType: 'spell',
    targets: [],
    resultText: '',
    hpChanges: [],
    isCancelled: false,
    actionDetails: {
        diceRolls: [
            { kind: 'attack', rollerId: 'A', targetId: 't', dice: d(5) },
            { kind: 'save', rollerId: 'B', targetId: 'B', dice: d(6) },
            { kind: 'save', rollerId: 'C', targetId: 'C', dice: d(7) },
            { kind: 'damage', rollerId: 'A', targetId: 't', dice: d(8) },
        ],
    },
} as unknown as BattleAction;

describe('diceThrowsOf roller ids', () => {
    it('tags every die with its group roller; saves mix owners', () => {
        const specs = diceThrowsOf(action);

        const roller = (i: number) =>
            specs[i].groups.flat().map((x) => x.rollerId);

        expect(specs).toHaveLength(3);
        expect(roller(0)).toEqual(['A']);
        expect(roller(1)).toEqual(['B', 'C']);
        expect(roller(2)).toEqual(['A']);
    });
});
