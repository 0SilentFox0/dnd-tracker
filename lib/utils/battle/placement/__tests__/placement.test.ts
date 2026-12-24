import { describe, expect, it } from 'vitest';

import {
    autoPlaceStarts,
    startCellError,
    startsBySlot,
    startSlotsOf,
    trimStarts,
} from '../index';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const hero = (id: string, side = ParticipantSide.ALLY) =>
    ({ id, type: ParticipantSourceType.CHARACTER, side }) as BattlePreparationParticipant;

const unit = (id: string, side: BattlePreparationParticipant['side'], quantity?: number, reserved?: number) =>
    ({ id, type: ParticipantSourceType.UNIT, side, quantity, reserved }) as BattlePreparationParticipant;

const map = (extra: Partial<BattleMapConfig> = {}) =>
    ({ cols: 10, rows: 8, gridType: 'square', ...extra }) as BattleMapConfig;

describe('startSlotsOf', () => {
    it('numbers slots in setup order and flags reserved', () => {
        const slots = startSlotsOf([
            hero('h'),
            unit('u', ParticipantSide.ENEMY, 3, 1),
        ]);

        expect(slots.map((s) => s.key)).toEqual([
            'character:h#0',
            'unit:u#0',
            'unit:u#1',
            'unit:u#2',
        ]);
        expect(slots.map((s) => s.reserved)).toEqual([false, false, false, true]);
        expect(slots[3]).toMatchObject({ id: 'u', side: 'enemy', index: 2 });
    });

    it('a unit in two rows: the second row counts on and keeps its own starts', () => {
        const setup = [
            { ...unit('u', ParticipantSide.ALLY), starts: [{ x: 0, y: 0 }] },
            {
                ...unit('u', ParticipantSide.ENEMY, 2),
                starts: [{ x: 5, y: 5 }, { x: 6, y: 5 }],
            },
        ];

        expect(
            startSlotsOf(setup).map((s) => [s.key, s.side, s.index, s.number])
        ).toEqual([
            ['unit:u#0', 'ally', 0, 1],
            ['unit:u#1', 'enemy', 0, 2],
            ['unit:u#2', 'enemy', 1, 3],
        ]);
        expect(startsBySlot(setup)).toEqual({
            'unit:u#0': { x: 0, y: 0 },
            'unit:u#1': { x: 5, y: 5 },
            'unit:u#2': { x: 6, y: 5 },
        });
    });
});

describe('startCellError', () => {
    const m = map({
        terrain: { '5:5': { kind: 'wall' } } as BattleMapConfig['terrain'],
    });

    const taken = new Set(['2:2']);

    it('returns null for a free cell', () => {
        expect(startCellError(m, { size: 1, to: { x: 1, y: 1 }, taken })).toBeNull();
    });

    it('detects outside, blocked and taken', () => {
        expect(startCellError(m, { size: 1, to: { x: 10, y: 0 }, taken })).toBe('outside');
        expect(startCellError(m, { size: 1, to: { x: 5, y: 5 }, taken })).toBe('blocked');
        expect(startCellError(m, { size: 1, to: { x: 2, y: 2 }, taken })).toBe('taken');
    });

    it('treats map.blocked cells (tile walls, void) as blocked', () => {
        const tiled = map({ blocked: ['3:3'] });

        expect(startCellError(tiled, { size: 1, to: { x: 3, y: 3 }, taken })).toBe('blocked');
        expect(startCellError(tiled, { size: 1, to: { x: 3, y: 4 }, taken })).toBeNull();
    });

    it('checks the whole footprint', () => {
        expect(startCellError(m, { size: 2, to: { x: 9, y: 0 }, taken })).toBe('outside');
        expect(startCellError(m, { size: 2, to: { x: 4, y: 4 }, taken })).toBe('blocked');
        expect(startCellError(m, { size: 2, to: { x: 1, y: 1 }, taken })).toBe('taken');
    });

    it('ignores size on hex grids', () => {
        const hex = map({ gridType: 'hex' });

        expect(startCellError(hex, { size: 2, to: { x: 9, y: 7 }, taken: new Set() })).toBeNull();
    });
});

describe('autoPlaceStarts', () => {
    const one = () => 1;

    it('places sides into their zones', () => {
        const m = map({
            startZones: {
                ally: [{ x: 0, y: 0, w: 2, h: 2 }],
                enemy: [{ x: 8, y: 6, w: 2, h: 2 }],
            },
        });

        const slots = startSlotsOf([hero('h'), unit('u', ParticipantSide.ENEMY, 2)]);

        const out = autoPlaceStarts(m, slots, {}, one);

        expect(out['character:h#0']).toEqual({ x: 0, y: 0 });
        expect(out['unit:u#0']).toEqual({ x: 8, y: 6 });
        expect(out['unit:u#1']).toEqual({ x: 9, y: 6 });
    });

    it('avoids map.blocked cells', () => {
        const m = map({ blocked: ['0:0', '0:1'] });

        const out = autoPlaceStarts(m, startSlotsOf([hero('h')]), {}, one);

        expect(out['character:h#0']).toEqual({ x: 0, y: 2 });
    });

    it('falls back to column bands and is deterministic', () => {
        const slots = startSlotsOf([hero('h'), unit('u', ParticipantSide.ENEMY, 2)]);

        const a = autoPlaceStarts(map(), slots, {}, one);

        const b = autoPlaceStarts(map(), slots, {}, one);

        expect(a).toEqual(b);
        expect(a['character:h#0']).toEqual({ x: 0, y: 0 });
        expect(a['unit:u#0']).toEqual({ x: 9, y: 0 });
        expect(a['unit:u#1']).toEqual({ x: 9, y: 1 });
    });

    it('skips reserved and already placed slots, never double-books', () => {
        const slots = startSlotsOf([unit('a', ParticipantSide.ALLY, 3, 1)]);

        const out = autoPlaceStarts(
            map(),
            slots,
            { 'unit:a#0': { x: 0, y: 0 } },
            one
        );

        expect(out['unit:a#0']).toBeUndefined();
        expect(out['unit:a#2']).toBeUndefined();
        expect(out['unit:a#1']).toEqual({ x: 0, y: 1 });
    });

    it('gives a size-2 creature a free 2x2', () => {
        const slots = startSlotsOf([hero('h'), hero('g')]);

        const out = autoPlaceStarts(map(), slots, {}, (s) => (s.id === 'h' ? 2 : 1));

        expect(out['character:h#0']).toEqual({ x: 0, y: 0 });
        expect(out['character:g#0']).toEqual({ x: 0, y: 2 });
    });

    it('leaves the rest unplaced when there is no room', () => {
        const m = map({
            cols: 2,
            rows: 1,
            startZones: { ally: [{ x: 0, y: 0, w: 1, h: 1 }], enemy: [] },
        });

        const slots = startSlotsOf([unit('u', ParticipantSide.ALLY, 3)]);

        const out = autoPlaceStarts(m, slots, {}, one);

        expect(Object.keys(out)).toEqual(['unit:u#0']);
    });
});

describe('trimStarts', () => {
    const p = { x: 0, y: 0 };

    it('cuts starts to quantity', () => {
        const e = { ...unit('u', 'ally', 2), starts: [p, p, p] };

        expect(trimStarts(e).starts).toHaveLength(2);
    });

    it('hero keeps at most one', () => {
        const e = { ...hero('h'), starts: [p, p] };

        expect(trimStarts(e).starts).toHaveLength(1);
    });

    it('drops an empty array', () => {
        const e = { ...hero('h'), starts: [] };

        expect('starts' in trimStarts(e)).toBe(false);
    });
});

describe('startsBySlot', () => {
    it('maps starts by slot key with null for gaps', () => {
        const out = startsBySlot([
            { ...unit('u', 'ally', 2), starts: [{ x: 1, y: 1 }] },
            hero('h'),
        ]);

        expect(out).toEqual({
            'unit:u#0': { x: 1, y: 1 },
            'unit:u#1': null,
            'character:h#0': null,
        });
    });
});

describe('trimStarts slot parity', () => {
    const p = { x: 0, y: 0 };

    it('character with quantity > 1 keeps one start', () => {
        const e = { ...hero('h'), quantity: 3, starts: [p, p, p] };

        expect(trimStarts(e).starts).toHaveLength(1);
    });

    it('unit with quantity 0 counts as one slot', () => {
        const e = { ...unit('u', 'ally', 0), starts: [p, p] };

        expect(trimStarts(e).starts).toHaveLength(1);
    });
});
