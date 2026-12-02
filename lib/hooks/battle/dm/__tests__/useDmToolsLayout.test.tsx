// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => vi.resetModules());

afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
});

const load = async () =>
    (await import('@/lib/hooks/battle/dm/useDmToolsLayout')).useDmToolsLayout;

const DEFAULTS = {
    drawerOpen: true,
    paletteOpen: true,
    blocks: { battle: true, party: true, atmosphere: false, sound: false },
};

describe('useDmToolsLayout', () => {
    it('starts with defaults', async () => {
        const useDmToolsLayout = await load();

        expect(renderHook(() => useDmToolsLayout()).result.current).toMatchObject(
            DEFAULTS
        );
    });

    it('persists toggles across remount', async () => {
        const useDmToolsLayout = await load();

        const first = renderHook(() => useDmToolsLayout());

        act(() => first.result.current.setDrawerOpen(false));
        act(() => first.result.current.setPaletteOpen(false));
        act(() => first.result.current.toggleBlock('sound'));
        first.unmount();

        expect(renderHook(() => useDmToolsLayout()).result.current).toMatchObject(
            {
                drawerOpen: false,
                paletteOpen: false,
                blocks: { ...DEFAULTS.blocks, sound: true },
            }
        );
        expect(JSON.parse(localStorage.getItem('dm-tools-layout') ?? '')).toMatchObject({
            drawerOpen: false,
        });
    });

    it('bad JSON gives defaults; partial data is completed', async () => {
        localStorage.setItem('dm-tools-layout', '{nope');

        const useDmToolsLayout = await load();

        expect(renderHook(() => useDmToolsLayout()).result.current).toMatchObject(
            DEFAULTS
        );

        vi.resetModules();
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ paletteOpen: false, blocks: { sound: 'x' } })
        );

        const again = await load();

        expect(renderHook(() => again()).result.current).toMatchObject({
            ...DEFAULTS,
            paletteOpen: false,
        });
    });

    it('keeps working in memory when storage throws', async () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('quota');
        });

        const useDmToolsLayout = await load();

        const { result } = renderHook(() => useDmToolsLayout());

        act(() => result.current.toggleBlock('atmosphere'));

        expect(result.current.blocks.atmosphere).toBe(true);
    });
});
