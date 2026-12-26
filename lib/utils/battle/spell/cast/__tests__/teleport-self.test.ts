import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { teleportTo } from '@/lib/utils/battle/spell/cast/movement/move-self';

const map = testMap(20, 10);

const caster = placed('c', { side: ParticipantSide.ALLY, at: { x: 2, y: 2 } });

const buddy = (x: number, y: number) =>
    placed('b', { side: ParticipantSide.ALLY, at: { x, y } });

const posOf = (r: ReturnType<typeof teleportTo>, id: string) =>
    r.participants.find((p) => p.basicInfo.id === id)?.battleData.position;

describe('teleportTo', () => {
    it('without options moves anywhere free', () => {
        const r = teleportTo(map, [caster], 'c', { x: 15, y: 8 });

        expect(posOf(r, 'c')).toEqual({ x: 15, y: 8 });
    });

    it('blocks a destination beyond maxCells', () => {
        const r = teleportTo(map, [caster], 'c', { x: 15, y: 2 }, { maxCells: 6 });

        expect(posOf(r, 'c')).toEqual({ x: 2, y: 2 });
    });

    it('allows a destination within maxCells', () => {
        const r = teleportTo(map, [caster], 'c', { x: 8, y: 2 }, { maxCells: 6 });

        expect(posOf(r, 'c')).toEqual({ x: 8, y: 2 });
    });

    it('carries an adjacent passenger next to the destination', () => {
        const b = buddy(3, 2);

        const r = teleportTo(
            map,
            [caster, b],
            'c',
            { x: 10, y: 5 },
            { passengerId: 'b' }
        );

        const landed = posOf(r, 'b') ?? { x: -9, y: -9 };

        expect(Math.max(Math.abs(landed.x - 10), Math.abs(landed.y - 5))).toBe(1);
    });

    it('leaves a non-adjacent passenger behind', () => {
        const b = buddy(6, 2);

        const r = teleportTo(
            map,
            [caster, b],
            'c',
            { x: 10, y: 5 },
            { passengerId: 'b' }
        );

        expect(posOf(r, 'b')).toEqual({ x: 6, y: 2 });
        expect(posOf(r, 'c')).toEqual({ x: 10, y: 5 });
    });
});
