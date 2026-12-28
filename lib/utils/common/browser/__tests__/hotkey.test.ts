import { afterEach, describe, expect, it, vi } from 'vitest';

import { hotkeyLabel, matchesChord } from '../hotkey';

const event = (init: Partial<KeyboardEvent> & { altGraph?: boolean }) =>
    ({
        key: 'x',
        code: 'KeyX',
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        getModifierState: (k: string) => k === 'AltGraph' && !!init.altGraph,
        ...init,
    }) as KeyboardEvent;

const on = (platform: string) =>
    vi.stubGlobal('navigator', { platform, userAgent: '' });

afterEach(() => vi.unstubAllGlobals());

describe('matchesChord', () => {
    it('Mod is Cmd on macOS and Ctrl elsewhere', () => {
        on('MacIntel');
        expect(matchesChord(event({ key: 's', code: 'KeyS', metaKey: true }), 'Mod-s')).toBe(true);
        expect(matchesChord(event({ key: 's', code: 'KeyS', ctrlKey: true }), 'Mod-s')).toBe(false);

        on('Win32');
        expect(matchesChord(event({ key: 's', code: 'KeyS', ctrlKey: true }), 'Mod-s')).toBe(true);
        expect(matchesChord(event({ key: 's', code: 'KeyS', metaKey: true }), 'Mod-s')).toBe(false);
    });

    it('uses the physical key for Cyrillic letters and Option characters', () => {
        on('MacIntel');
        expect(matchesChord(event({ key: 'Ч', metaKey: true, shiftKey: true }), 'Mod-Shift-x')).toBe(true);
        expect(matchesChord(event({ key: '®', code: 'KeyR', metaKey: true, altKey: true }), 'Mod-Alt-r')).toBe(true);
        on('Win32');
        expect(matchesChord(event({ key: 'к', code: 'KeyR', ctrlKey: true, altKey: true }), 'Mod-Alt-r')).toBe(true);
    });

    it('lets a Latin letter win over its position and needs the exact modifiers', () => {
        on('Win32');
        expect(matchesChord(event({ key: 'q', code: 'KeyA', ctrlKey: true, altKey: true }), 'Mod-Alt-q')).toBe(true);
        expect(matchesChord(event({ key: 's', code: 'KeyS', ctrlKey: true, shiftKey: true }), 'Mod-s')).toBe(false);
    });

    it('leaves characters typed with AltGr alone', () => {
        on('Win32');

        const typed = event({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true });

        expect(matchesChord(typed, 'Mod-Alt-q')).toBe(false);
    });
});

describe('hotkeyLabel', () => {
    it('follows the platform', () => {
        expect(hotkeyLabel('Mod-Shift-x', true)).toBe('⇧⌘X');
        expect(hotkeyLabel('Ctrl-Alt-q', true)).toBe('⌃⌥Q');
        expect(hotkeyLabel('Mod-Alt-r', false)).toBe('Ctrl+Alt+R');
        expect(hotkeyLabel('Escape', false)).toBe('Esc');
    });
});
