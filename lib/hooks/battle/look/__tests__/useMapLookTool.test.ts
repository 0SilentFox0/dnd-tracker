// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LookController } from '../types';
import { useMapLookTool } from '../useMapLookTool';

afterEach(cleanup);

const GRID = { cols: 10, rows: 10 };

function setup(enabled = true) {
    const controller: LookController = {
        look: { floor: 1, wall: 'stone' },
        lights: [],
        pending: false,
        setLook: vi.fn(),
        setLights: vi.fn(),
    };

    const hook = renderHook(() =>
        useMapLookTool({ controller: enabled ? controller : null, grid: GRID })
    );

    return { ...hook, controller };
}

describe('useMapLookTool', () => {
    it('is null without a controller', () => {
        expect(setup(false).result.current).toBeNull();
    });

    it('is idle by default: no editing, slot inactive', () => {
        const { result } = setup();

        expect(result.current?.active).toBe(false);
        expect(result.current?.editing).toBeNull();
        expect(result.current?.slot.toolActive).toBe(false);
        expect(result.current?.slot.panLocked).toBe(false);
    });

    it('the paint tool routes clicks to the zone brush', () => {
        const { result, controller } = setup();

        act(() => result.current!.setTool('paint'));
        act(() => result.current!.look.setBrush('zone'));
        act(() => result.current!.slot.clickCell({ x: 1, y: 1 }));
        act(() => result.current!.slot.clickCell({ x: 2, y: 2 }));

        expect(controller.setLook).toHaveBeenCalledTimes(1);
        expect(controller.setLights).not.toHaveBeenCalled();
    });

    it('the light tool routes clicks to lamps', () => {
        const { result, controller } = setup();

        act(() => result.current!.setTool('light'));
        act(() => result.current!.slot.clickCell({ x: 3, y: 4 }));

        expect(controller.setLights).toHaveBeenCalledWith([
            expect.objectContaining({ x: 3, y: 4 }),
        ]);
        expect(controller.setLook).not.toHaveBeenCalled();
    });

    it('editing.stroke exists only for paint with the cell brush', () => {
        const { result } = setup();

        act(() => result.current!.setTool('paint'));
        expect(result.current?.editing?.stroke).toBeTypeOf('function');

        act(() => result.current!.look.setBrush('zone'));
        expect(result.current?.editing).not.toBeNull();
        expect(result.current?.editing?.stroke).toBeNull();

        act(() => result.current!.setTool('light'));
        expect(result.current?.editing?.stroke).toBeNull();
    });

    it('a picked zone corner shows up in editing.picked', () => {
        const { result } = setup();

        act(() => result.current!.setTool('paint'));
        act(() => result.current!.look.setBrush('zone'));
        act(() => result.current!.slot.clickCell({ x: 1, y: 2 }));

        expect(result.current?.editing?.picked).toEqual({ x: 1, y: 2 });
    });

    it('Escape and closeTool close the tool', () => {
        const { result } = setup();

        act(() => result.current!.setTool('paint'));
        expect(result.current?.active).toBe(true);

        act(() => {
            document.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'Escape',
                    bubbles: true,
                    cancelable: true,
                })
            );
        });
        expect(result.current?.active).toBe(false);

        act(() => result.current!.setTool('light'));
        act(() => result.current!.slot.closeTool());
        expect(result.current?.tool).toBe('none');
    });
});
