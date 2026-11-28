import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { reanchorTurnIndex } from '@/lib/utils/battle/turn/reanchor-turn-index';

const roster = ['a', 'b', 'c', 'd'].map((id) =>
    makeParticipant({ id, side: ParticipantSide.ALLY })
);

const without = (id: string) => roster.filter((p) => p.basicInfo.id !== id);

describe('reanchorTurnIndex', () => {
    it('shifts back when someone before the current leaves', () => {
        expect(reanchorTurnIndex(roster, without('a'), 2)).toBe(1);
    });

    it('keeps the index when someone after the current leaves', () => {
        expect(reanchorTurnIndex(roster, without('d'), 1)).toBe(1);
    });

    it('finds the current by id after an insertion before it', () => {
        const after = [roster[0], roster[1], roster[2], roster[3]].reverse();

        expect(reanchorTurnIndex(roster, after, 0)).toBe(3);
    });

    it('returns null when the current one left a non-empty roster', () => {
        expect(reanchorTurnIndex(roster, without('c'), 2)).toBeNull();
    });

    it('returns 0 for an empty roster', () => {
        expect(reanchorTurnIndex(roster, [], 2)).toBe(0);
    });

    it('clamps an out-of-range index', () => {
        expect(reanchorTurnIndex(roster, without('d'), 9)).toBe(2);
    });
});
