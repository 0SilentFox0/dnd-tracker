// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { modeOfHotkey, useViewHotkeys } from '../useViewHotkeys';

import { markTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';

const press = (code: string, init: KeyboardEventInit = {}, el?: HTMLElement) =>
    (el ?? window).dispatchEvent(
        new KeyboardEvent('keydown', { code, bubbles: true, ...init })
    );

afterEach(() => {
    document.body.innerHTML = '';
});

describe('useViewHotkeys', () => {
    it('is silent while the terrain editor is open', () => {
        const run = vi.fn();

        const release = markTerrainEditorOpen();

        renderHook(() => useViewHotkeys(true, run));
        press('KeyH', { key: 'h' });
        release();
        press('KeyH', { key: 'h' });

        expect(run).toHaveBeenCalledTimes(1);
    });

    it('maps physical keys to the view controls', () => {
        const run = vi.fn();

        renderHook(() => useViewHotkeys(true, run));
        press('KeyT', { key: 't' });
        press('KeyL', { key: 'x' });
        press('KeyB', { key: 'B' });
        press('KeyG', { key: 'y' });
        press('KeyH', { key: 'h' });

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
        press('KeyT', { ctrlKey: true });
        press('KeyT', { metaKey: true });
        press('KeyT', {}, input);
        press('KeyT', {}, inner);
        press('KeyQ');

        expect(run).not.toHaveBeenCalled();
    });

    it('does nothing while disabled', () => {
        const run = vi.fn();

        renderHook(() => useViewHotkeys(false, run));
        press('KeyT');

        expect(run).not.toHaveBeenCalled();
    });

    it('resolves mode hotkeys only', () => {
        expect(modeOfHotkey('build')).toBe('build');
        expect(modeOfHotkey('play')).toBe('play');
        expect(modeOfHotkey('tree')).toBeNull();
    });
});
