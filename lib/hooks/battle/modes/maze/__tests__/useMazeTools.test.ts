// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMazePlaceUnit } from '../useMazePlaceUnit';
import { useMazeTools } from '../useMazeTools';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { lookFloorGrid } from '@/lib/utils/battle/look/paint';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import type { MazeConfig } from '@/types/battle-grid';

function setup(maze: Partial<MazeConfig> = {}, isDM = true) {
    const scene = fakeScene({ isDM, map: mazeMap(maze, 8, 6) });

    const maze$ = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };

    Object.assign(scene.value.actions, { maze: maze$ });

    const { result } = renderHook(
        () => ({ tools: useMazeTools(), placeUnit: useMazePlaceUnit() }),
        { wrapper: scene.wrapper }
    );

    const tools = () => {
        const t = result.current.tools;

        if (!t) throw new Error('інструменти вимкнені');

        return t;
    };

    const stroke = () => {
        const e = tools().editing;

        if (!e) throw new Error('інструмент не активний');

        return e.stroke;
    };

    const placeUnit = () => {
        const place = result.current.placeUnit;

        if (!place) throw new Error('розміщення вимкнене');

        return place;
    };

    return { result, tools, stroke, placeUnit, mutate: maze$.mutate, scene };
}

describe('useMazeTools', () => {
    it('гравцеві інструменти вимкнені', () => {
        expect(setup({}, false).result.current.tools).toBeNull();
        expect(setup({}, false).result.current.placeUnit).toBeUndefined();
    });

    it('canGenerate — до першого кроку', () => {
        expect(setup().tools().state.canGenerate).toBe(true);
        expect(setup({ moved: true }).tools().state.canGenerate).toBe(false);
    });

    it('штрих по 3 ребрах — один запит add', () => {
        const { tools, stroke, mutate } = setup();

        act(() => tools().actions.setTool('walls'));
        act(() => stroke().begin('1:1:e'));
        act(() => stroke().enter('1:2:e'));
        act(() => stroke().enter('1:3:e'));

        expect(stroke().pending.size).toBe(3);

        act(() => stroke().end());

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'walls',
            add: ['1:1:e', '1:2:e', '1:3:e'],
            remove: [],
        });
    });

    it('перше ребро — стіна: штрих прибирає лише стіни', () => {
        const { tools, stroke, mutate } = setup({ walls: ['1:1:e', '1:3:e'] });

        act(() => tools().actions.setTool('walls'));
        act(() => stroke().begin('1:1:e'));
        act(() => stroke().enter('1:2:e'));
        act(() => stroke().enter('1:3:e'));
        act(() => stroke().end());

        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'walls',
            add: [],
            remove: ['1:1:e', '1:3:e'],
        });
    });

    it('зона — два кути дають look із paint лише в прямокутнику', () => {
        const { tools, mutate } = setup();

        act(() => tools().look.setBrush('zone'));
        act(() => tools().look.pickFloor(7));
        act(() => tools().actions.clickCell({ x: 4, y: 3 }));

        expect(mutate).not.toHaveBeenCalled();

        act(() => tools().actions.clickCell({ x: 2, y: 1 }));

        const { look } = mutate.mock.calls[0][0];

        const at = lookFloorGrid(look);

        expect(at(2, 1)).toBe(7);
        expect(at(4, 3)).toBe(7);
        expect(at(5, 3)).not.toBe(7);
        expect(look.zones).toBeUndefined();
        expect(tools().state.tool).toBe('paint');
    });

    it('fillAll шле look без paint і зон', () => {
        const { tools, mutate } = setup({
            look: { floor: 1, wall: 'stone', paint: { '0:0': 'r1:AA' } },
        });

        act(() => tools().look.pickFloor(7));
        act(() => tools().look.fillAll());

        expect(mutate.mock.calls[0][0].look).toEqual({
            floor: 7,
            wall: 'stone',
            zones: [],
        });
    });

    it('штрих клітинками шле один look на штрих', () => {
        const { tools, mutate } = setup();

        act(() => tools().look.pickFloor(7));
        act(() => tools().look.stroke.begin({ x: 1, y: 1 }));
        act(() => tools().look.stroke.enter({ x: 2, y: 1 }));
        act(() => tools().look.stroke.end());

        expect(mutate).toHaveBeenCalledTimes(1);

        const at = lookFloorGrid(mutate.mock.calls[0][0].look);

        expect([at(1, 1), at(2, 1), at(3, 1)]).toEqual([7, 7, at(3, 1)]);
        expect(at(3, 1)).not.toBe(7);
    });

    it('pickWall скидає зони, reset шле look: null', () => {
        const { tools, mutate } = setup({
            look: {
                floor: 1,
                wall: 'stone',
                zones: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, floor: 2 }],
            },
        });

        act(() => tools().look.pickWall('brick'));

        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'look',
            look: { floor: 1, wall: 'brick', zones: [] },
        });

        act(() => tools().look.reset());

        expect(mutate.mock.calls[1][0]).toEqual({ op: 'look', look: null });
    });

    it('світло: пресет вмикає інструмент, радіус і колір правлять лампу, клік ставить і прибирає', () => {
        const { tools, mutate } = setup();

        act(() => tools().look.light.selectPreset('lantern'));
        act(() => tools().look.light.set({ radius: 3, color: '#112233' }));

        expect(tools().state.tool).toBe('light');
        expect(tools().look.light.preset).toBe('lantern');

        act(() => tools().actions.clickCell({ x: 2, y: 2 }));

        expect(mutate.mock.calls[0][0].look.lights).toEqual([
            expect.objectContaining({
                x: 2,
                y: 2,
                radius: 3,
                color: '#112233',
            }),
        ]);
    });

    it('телепорт — два кліки дають один запит із парою', () => {
        const { tools, mutate } = setup();

        act(() => tools().actions.setTool('teleport'));
        act(() => tools().actions.clickCell({ x: 1, y: 1 }));

        expect(mutate).not.toHaveBeenCalled();
        expect(tools().editing?.picked).toEqual({ x: 1, y: 1 });

        act(() => tools().actions.clickCell({ x: 6, y: 4 }));

        expect(mutate).toHaveBeenCalledTimes(1);
        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'teleport',
            pair: [
                { x: 1, y: 1 },
                { x: 6, y: 4 },
            ],
        });
        expect(tools().editing?.picked).toBeNull();
    });

    it('клік по наявному телепорту прибирає пару', () => {
        const { tools, mutate } = setup({
            teleports: [
                [
                    { x: 1, y: 1 },
                    { x: 6, y: 4 },
                ],
            ],
        });

        act(() => tools().actions.setTool('teleport'));
        act(() => tools().actions.clickCell({ x: 6, y: 4 }));

        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'teleport',
            pair: null,
            removeAt: { x: 6, y: 4 },
        });
    });

    it('вихід у зоні старту — підказка без запиту, будь-яка інша клітинка дозволена', () => {
        const { tools, mutate, scene } = setup({ starts: ['3:3'] });

        act(() => tools().actions.setTool('exit'));
        act(() => tools().actions.clickCell({ x: 3, y: 3 }));

        expect(mutate).not.toHaveBeenCalled();
        expect(scene.confirm).toHaveBeenCalledWith(
            expect.objectContaining({ description: MAZE_TEXTS.exitInStart })
        );

        act(() => tools().actions.clickCell({ x: 0, y: 3 }));

        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'exit',
            cell: { x: 0, y: 3 },
        });
    });

    it('туман — клік перемикає клітинку', () => {
        const { tools, mutate } = setup({ fog: ['2:2'] });

        act(() => tools().actions.setTool('fog'));
        act(() => tools().actions.clickCell({ x: 2, y: 2 }));
        act(() => tools().actions.clickCell({ x: 3, y: 2 }));

        expect(mutate.mock.calls.map((c) => c[0])).toEqual([
            { op: 'fog', cells: ['2:2'], on: false },
            { op: 'fog', cells: ['3:2'], on: true },
        ]);
    });

    it('генерація з виходом «Вибрати на карті» чекає на крайню клітинку', () => {
        const { tools, mutate } = setup();

        act(() =>
            tools().actions.generate({
                difficulty: 'hard',
                teleportPairs: 2,
                fogPatches: 3,
                exit: 'pick',
            })
        );

        expect(mutate).not.toHaveBeenCalled();
        expect(tools().state.tool).toBe('exit');

        act(() => tools().actions.clickCell({ x: 7, y: 2 }));

        expect(mutate.mock.calls[0][0]).toEqual({
            op: 'generate',
            difficulty: 'hard',
            teleportPairs: 2,
            fogPatches: 3,
            exit: { x: 7, y: 2 },
        });
        expect(tools().state.tool).toBe('none');
    });

    it('юніт із діалогу ставиться кліком по клітинці', () => {
        const { tools, placeUnit, scene } = setup();

        const body = {
            sourceId: 'u1',
            type: ParticipantSourceType.UNIT,
            side: ParticipantSide.ENEMY,
            quantity: 1,
        };

        act(() => placeUnit()(body));

        expect(tools().state.tool).toBe('placeUnit');

        act(() => tools().actions.clickCell({ x: 4, y: 4 }));

        expect(scene.value.actions.addParticipant.mutate).toHaveBeenCalledWith({
            ...body,
            position: { x: 4, y: 4 },
        });
        expect(tools().state.tool).toBe('none');
    });

    it('«Динамічне світло» вмикає darkness і вимикає назад через map-light', () => {
        const off = setup();

        expect(off.tools().state.dynamicLight).toBe(false);
        act(() => off.tools().actions.toggleDynamicLight());
        expect(off.scene.value.actions.mapLight.mutate).toHaveBeenCalledWith({
            ambientLight: 'darkness',
        });

        const scene = fakeScene({
            isDM: true,
            map: { ...mazeMap({}, 8, 6), ambientLight: 'darkness' },
        });

        const { result } = renderHook(() => useMazeTools(), {
            wrapper: scene.wrapper,
        });

        expect(result.current?.state.dynamicLight).toBe(true);
        act(() => result.current?.actions.toggleDynamicLight());
        expect(scene.value.actions.mapLight.mutate).toHaveBeenCalledWith({
            ambientLight: null,
        });
    });

    it('світло/темрява, розкидати старти, перетасувати', () => {
        const { tools, mutate } = setup({ dark: true });

        act(() => tools().actions.toggleDark());
        act(() => tools().actions.scatterStarts());
        act(() =>
            tools().actions.reshuffle('scatter', {
                teleportPairs: 1,
                fogPatches: 0,
            })
        );

        expect(mutate.mock.calls.map((c) => c[0])).toEqual([
            { op: 'dark', on: false },
            { op: 'scatterStarts' },
            {
                op: 'reshuffle',
                mode: 'scatter',
                teleportPairs: 1,
                fogPatches: 0,
            },
        ]);
    });

    it('illusion: pairs зі стану, set/clear шлють op illusion', () => {
        const pair = {
            a: 'h1',
            b: 'h2',
            aSees: { name: 'Орк' },
            bSees: { name: 'Ельф', unitId: 'u1' },
        };

        const { tools, mutate } = setup({ illusionSwap: { pairs: [pair] } });

        expect(tools().illusion.pairs).toEqual([pair]);

        const groups = [
            {
                heroes: [
                    { id: 'h1', disguise: pair.bSees },
                    { id: 'h2', disguise: pair.aSees },
                ],
            },
        ];

        act(() => tools().illusion.set(groups));
        act(() => tools().illusion.clear());

        expect(mutate.mock.calls.map((c) => c[0])).toEqual([
            { op: 'illusion', groups },
            { op: 'illusion', groups: [] },
        ]);
    });

    it('Esc вимикає інструмент', () => {
        const { tools } = setup();

        act(() => tools().actions.setTool('fog'));
        act(() => {
            window.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape' })
            );
        });

        expect(tools().state.tool).toBe('none');
    });
});
