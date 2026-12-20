// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCallMuteHotkey } from '../use-call-hotkey';

import { useSuppressSingleKeys } from '@/lib/hooks/common';

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const press = (init: KeyboardEventInit = {}, target: EventTarget = window) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            code: 'KeyM',
            bubbles: true,
            ...init,
        })
    );

describe('useCallMuteHotkey', () => {
    it('fires on M while enabled only', () => {
        const toggle = vi.fn();

        const { rerender } = renderHook(
            ({ on }) => useCallMuteHotkey(on, toggle),
            { initialProps: { on: false } }
        );

        press();
        expect(toggle).not.toHaveBeenCalled();

        rerender({ on: true });
        press();
        expect(toggle).toHaveBeenCalledOnce();
    });

    it('ignores typing, modifiers and repeats', () => {
        const toggle = vi.fn();

        renderHook(() => useCallMuteHotkey(true, toggle));

        const input = document.createElement('input');

        document.body.append(input);

        press({}, input);
        press({ ctrlKey: true });
        press({ repeat: true });

        expect(toggle).not.toHaveBeenCalled();
    });

    it('is silent while suppressed and works again after', () => {
        const toggle = vi.fn();

        renderHook(() => useCallMuteHotkey(true, toggle));

        const suppressed = renderHook(() => useSuppressSingleKeys());

        press();
        expect(toggle).not.toHaveBeenCalled();

        suppressed.unmount();
        press();
        expect(toggle).toHaveBeenCalledOnce();
    });
});
