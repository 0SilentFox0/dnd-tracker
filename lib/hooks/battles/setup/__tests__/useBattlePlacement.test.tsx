// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useBattleParticipants } from '../useBattleParticipants';
import { useBattlePlacement } from '../useBattlePlacement';
import { useStartZoneDraw } from '../useStartZoneDraw';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const baseMap = (patch: Partial<BattleMapConfig> = {}): BattleMapConfig =>
    ({ cols: 6, rows: 6, background: null, opacity: 1, ...patch }) as BattleMapConfig;

const setup = (initialMap: BattleMapConfig | null = baseMap()) =>
    renderHook(
        ({ map }) => {
            const participants = useBattleParticipants();

            const placement = useBattlePlacement({ participants, map, sizeOf: () => 1 });

            return { participants, placement };
        },
        { initialProps: { map: initialMap } }
    );

const addWolves = (r: ReturnType<typeof setup>, quantity = 2, side: ParticipantSide = ParticipantSide.ENEMY) =>
    act(() =>
        r.result.current.participants.actions.addToSide(
            'wolf',
            ParticipantSourceType.UNIT,
            side,
            quantity
        )
    );

describe('participants starts', () => {
    it('setQuantity trims starts, remove drops the entry', () => {
        const r = setup();

        addWolves(r, 3);
        act(() => r.result.current.placement.autoPlace());
        expect(r.result.current.participants.list[0].starts).toHaveLength(3);

        act(() => r.result.current.participants.actions.setQuantity('wolf', 1));
        expect(r.result.current.participants.list[0].starts).toHaveLength(1);

        act(() => r.result.current.participants.actions.remove('wolf'));
        expect(r.result.current.participants.list).toEqual([]);
    });

    it('addToSide with a smaller quantity trims starts', () => {
        const r = setup();

        addWolves(r, 3);
        act(() => r.result.current.placement.autoPlace());
        addWolves(r, 1);
        expect(r.result.current.participants.list[0].starts).toHaveLength(1);
    });

    it('setReserve trims starts of reserved slots and un-reserving does not revive them', () => {
        const r = setup();

        addWolves(r, 3);
        act(() => r.result.current.placement.autoPlace());
        act(() => r.result.current.participants.actions.setReserve('wolf', 2));
        expect(r.result.current.participants.list[0].starts).toHaveLength(1);
        act(() => r.result.current.participants.actions.setReserve('wolf', 0));
        expect(r.result.current.placement.unplaced).toHaveLength(2);
    });

    it('side change clears starts', () => {
        const r = setup();

        addWolves(r, 2);
        act(() => r.result.current.placement.autoPlace());
        addWolves(r, 2, ParticipantSide.ALLY);
        expect(r.result.current.participants.list[0].starts).toBeUndefined();
    });
});

describe('useBattlePlacement', () => {
    it('place writes starts with null padding and clears selection', () => {
        const r = setup();

        addWolves(r);
        act(() => r.result.current.placement.select('unit:wolf#1'));
        act(() => r.result.current.placement.place({ x: 2, y: 2 }));

        expect(r.result.current.participants.list[0].starts).toEqual([null, { x: 2, y: 2 }]);
        expect(r.result.current.placement.selected).toBeNull();
        expect(r.result.current.placement.unplaced.map((s) => s.key)).toEqual(['unit:wolf#0']);
    });

    it('rejects taken and blocked cells', () => {
        const r = setup(baseMap({ terrain: { '1:1': { kind: 'wall' } } as BattleMapConfig['terrain'] }));

        addWolves(r);
        act(() => r.result.current.placement.select('unit:wolf#0'));
        act(() => r.result.current.placement.place({ x: 1, y: 1 }));
        expect(r.result.current.participants.list[0].starts).toBeUndefined();

        act(() => r.result.current.placement.place({ x: 0, y: 0 }));
        act(() => r.result.current.placement.select('unit:wolf#1'));
        act(() => r.result.current.placement.place({ x: 0, y: 0 }));
        expect(r.result.current.participants.list[0].starts).toEqual([{ x: 0, y: 0 }]);
    });

    it('autoPlace keeps manual starts, clear empties', () => {
        const r = setup();

        addWolves(r);
        act(() => r.result.current.placement.select('unit:wolf#0'));
        act(() => r.result.current.placement.place({ x: 3, y: 3 }));
        act(() => r.result.current.placement.autoPlace());

        const starts = r.result.current.participants.list[0].starts ?? [];

        expect(starts[0]).toEqual({ x: 3, y: 3 });
        expect(starts[1]).not.toBeNull();

        act(() => r.result.current.placement.move('unit:wolf#0', { x: 4, y: 4 }));
        expect(r.result.current.participants.list[0].starts?.[0]).toEqual({ x: 4, y: 4 });

        act(() => r.result.current.placement.clear('unit:wolf#0'));
        expect(r.result.current.participants.list[0].starts?.[0]).toBeNull();

        act(() => r.result.current.placement.clear());
        expect(r.result.current.participants.list[0].starts).toBeUndefined();
    });

    it('outOfMap counts starts after the map shrinks', () => {
        const r = setup();

        addWolves(r);
        act(() => r.result.current.placement.select('unit:wolf#0'));
        act(() => r.result.current.placement.place({ x: 5, y: 5 }));
        expect(r.result.current.placement.outOfMap).toBe(0);

        r.rerender({ map: baseMap({ cols: 3, rows: 3 }) });
        expect(r.result.current.placement.outOfMap).toBe(1);
    });

    it('hint reflects zones', () => {
        const r = setup(baseMap({ startZones: { ally: [], enemy: [{ x: 0, y: 0, w: 2, h: 2 }] } }));

        addWolves(r);
        expect(r.result.current.placement.hint({ x: 1, y: 1 }, 'unit:wolf#0')).toBe('ok');
        expect(r.result.current.placement.hint({ x: 4, y: 4 }, 'unit:wolf#0')).toBe('outside-zone');
    });
});

describe('useStartZoneDraw', () => {
    const run = () => {
        let zones = { ally: [] as never[], enemy: [] } as NonNullable<BattleMapConfig['startZones']>;

        const hook = renderHook(
            ({ z }) =>
                useStartZoneDraw({
                    side: ParticipantSide.ENEMY,
                    zones: z,
                    setZones: (n) => {
                        zones = n;
                    },
                    bounds: { cols: 6, rows: 6 },
                }),
            { initialProps: { z: zones } }
        );

        return { hook, get: () => zones };
    };

    it('draws a normalized, clamped rect', () => {
        const { hook, get } = run();

        act(() => hook.result.current.start({ x: 3, y: 4 }));
        act(() => hook.result.current.over({ x: 1, y: 9 }));
        expect(hook.result.current.draft).toEqual({ x: 1, y: 4, w: 3, h: 2 });
        act(() => hook.result.current.end());
        expect(get().enemy).toEqual([{ x: 1, y: 4, w: 3, h: 2 }]);
        expect(hook.result.current.drawing).toBe(false);
    });

    it('a single click gives a 1x1 rect; removeAt removes the rect under the cell', () => {
        const { hook, get } = run();

        act(() => hook.result.current.start({ x: 2, y: 2 }));
        act(() => hook.result.current.end());
        expect(get().enemy).toEqual([{ x: 2, y: 2, w: 1, h: 1 }]);

        hook.rerender({ z: get() });
        act(() => hook.result.current.removeAt({ x: 2, y: 2 }));
        expect(get().enemy).toEqual([]);
    });
});

describe('useStartZoneDraw: stroke and cancel', () => {
    it('fromCells adds the bounding rect of the stroke for the side', () => {
        const setZones = vi.fn();

        const { result } = renderHook(() =>
            useStartZoneDraw({
                side: 'enemy',
                zones: { ally: [], enemy: [] },
                setZones,
                bounds: { cols: 5, rows: 5 },
            })
        );

        result.current.fromCells([
            { x: 3, y: 1 },
            { x: 2, y: 2 },
            { x: 9, y: 2 },
        ]);

        expect(setZones).toHaveBeenCalledWith({
            ally: [],
            enemy: [{ x: 2, y: 1, w: 3, h: 2 }],
        });
    });

    it('cancel drops an in-progress draft without writing', () => {
        const setZones = vi.fn();

        const { result } = renderHook(() =>
            useStartZoneDraw({ side: 'ally', zones: { ally: [], enemy: [] }, setZones })
        );

        act(() => result.current.start({ x: 1, y: 1 }));
        expect(result.current.drawing).toBe(true);

        act(() => result.current.cancel());
        act(() => result.current.end());

        expect(result.current.drawing).toBe(false);
        expect(setZones).not.toHaveBeenCalled();
    });
});
