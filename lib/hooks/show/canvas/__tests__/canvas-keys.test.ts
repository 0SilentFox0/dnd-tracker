// @vitest-environment happy-dom
import type { KeyboardEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { handleCanvasKey, type KeyEnv } from '../canvas-keys';

const key = (code: string) =>
    ({
        code,
        key: code,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        target: null,
        nativeEvent: { code, key: code } as KeyboardEvent['nativeEvent'],
        preventDefault: vi.fn(),
    }) as unknown as KeyboardEvent<HTMLElement>;

const env = (picker: boolean) => {
    const addEffect = vi.fn();

    const setShape = vi.fn();

    const e = {
        undo: {},
        tool: 'zoneReveal',
        selection: null,
        zones: { picker, draft: null, setShape },
        textOpen: false,
        addEffect,
        setTool: vi.fn(),
    } as unknown as KeyEnv;

    return { e, addEffect, setShape };
};

describe('handleCanvasKey digits', () => {
    it('with the effect picker open Digit2 adds an effect, not a shape', () => {
        const { e, addEffect, setShape } = env(true);

        handleCanvasKey(key('Digit2'), e);

        expect(addEffect).toHaveBeenCalledWith('rain');
        expect(setShape).not.toHaveBeenCalled();
    });

    it('without the picker Digit2 picks a zone shape', () => {
        const { e, addEffect, setShape } = env(false);

        handleCanvasKey(key('Digit2'), e);

        expect(setShape).toHaveBeenCalledTimes(1);
        expect(addEffect).not.toHaveBeenCalled();
    });

    it('with the picker open palette hotkeys do nothing', () => {
        const { e, addEffect, setShape } = env(true);

        const toggleAnimate = vi.fn();

        (e.zones as unknown as { toggleAnimate: () => void }).toggleAnimate =
            toggleAnimate;

        for (const code of ['KeyP', 'KeyM', 'Digit9'])
            handleCanvasKey(key(code), e);

        expect(e.setTool).not.toHaveBeenCalled();
        expect(toggleAnimate).not.toHaveBeenCalled();
        expect(setShape).not.toHaveBeenCalled();
        expect(addEffect).not.toHaveBeenCalled();
    });
});
