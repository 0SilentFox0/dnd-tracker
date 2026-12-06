// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { modeOfHotkey, useViewHotkeys } from '../useViewHotkeys';

const press = (key: string, init: KeyboardEventInit = {}, el?: HTMLElement) =>
    (el ?? window).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, ...init })
    );

afterEach(() => {
    document.body.innerHTML = '';
});

describe('useViewHotkeys', () => {
    it('maps latin and ukrainian letters to the view controls', () => {
        const run = vi.fn();

        renderHook(() => useViewHotkeys(true, run));
        press('t');
        press('д');
        press('B');
        press('п');
        press('h');

        expect(run.mock.calls.map(([k]) => k)).toEqual([
            'tree',
            'layers',
            'build',
            'play',
            'eyes',
        ]);
    });

    it('ignores modifiers, typing, dialogs and unknown keys', () => {
        const run = vi.fn();

        renderHook(() => useViewHotkeys(true, run));

        const input = document.createElement('input');

        const dialog = document.createElement('div');

        dialog.setAttribute('role', 'dialog');

        const inner = document.createElement('button');

        dialog.append(inner);
        document.body.append(input, dialog);
        press('t', { ctrlKey: true });
        press('t', { metaKey: true });
        press('t', {}, input);
        press('t', {}, inner);
        press('q');

        expect(run).not.toHaveBeenCalled();
    });

    it('does nothing while disabled', () => {
        const run = vi.fn();

        renderHook(() => useViewHotkeys(false, run));
        press('t');

        expect(run).not.toHaveBeenCalled();
    });

    it('resolves mode hotkeys only', () => {
        expect(modeOfHotkey('build')).toBe('build');
        expect(modeOfHotkey('play')).toBe('play');
        expect(modeOfHotkey('tree')).toBeNull();
    });
});
