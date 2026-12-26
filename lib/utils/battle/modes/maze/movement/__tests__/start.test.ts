import { describe, expect, it } from 'vitest';

import { startMaze } from '../start';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';

describe('startMaze placeAll', () => {
    const order = () => [
        placed('h', { side: ParticipantSide.ALLY, at: { x: 3, y: 3 } }),
        placed("e", { at: { x: 6, y: 1 } }),
    ];

    it('keeps positions by default', () => {
        const { participants } = startMaze(mazeMap(), order());

        expect(participants[1].battleData.position).toEqual({ x: 6, y: 1 });
    });

    it('re-places everyone when the maze asks for it: heroes on the edge', () => {
        const { participants } = startMaze(
            mazeMap({ placeAll: true }),
            order()
        );

        const at = participants[0].battleData.position!;

        expect([0, 7]).toContain(at.x === 0 || at.x === 7 ? at.x : at.y);
        expect(participants[1].battleData.position).not.toEqual({ x: 6, y: 1 });
    });
});
