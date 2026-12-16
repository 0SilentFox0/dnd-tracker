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

const DEFAULTS = { activeTab: 'battle', backTab: 'battle' };

describe('useDmToolsLayout', () => {
    it('starts on the battle tab', async () => {
        const useDmToolsLayout = await load();

        expect(renderHook(() => useDmToolsLayout()).result.current).toMatchObject(
            DEFAULTS
        );
    });

    it('persists the tab across remount and remembers where the log was opened from', async () => {
        const useDmToolsLayout = await load();

        const first = renderHook(() => useDmToolsLayout());

        act(() => first.result.current.setActiveTab('party'));
        act(() => first.result.current.setActiveTab('log'));
        first.unmount();

        expect(renderHook(() => useDmToolsLayout()).result.current).toMatchObject(
            { activeTab: 'log', backTab: 'party' }
        );
        expect(
            JSON.parse(localStorage.getItem('dm-tools-layout') ?? '')
        ).toMatchObject({ activeTab: 'log', backTab: 'party' });
    });

    it('migrates the pre-tabs block flags to the first open block', async () => {
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({
                drawerOpen: false,
                paletteOpen: false,
                blocks: { battle: false, party: false, sound: true },
            })
        );

        const useDmToolsLayout = await load();

        expect(
            renderHook(() => useDmToolsLayout()).result.current
        ).toMatchObject({ activeTab: 'sound' });
    });

    it('bad JSON and unknown tabs give defaults', async () => {
        localStorage.setItem('dm-tools-layout', '{nope');

        const useDmToolsLayout = await load();

        expect(renderHook(() => useDmToolsLayout()).result.current).toMatchObject(
            DEFAULTS
        );

        vi.resetModules();
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ activeTab: 'nope', blocks: { sound: 'x' } })
        );

        const again = await load();

        expect(renderHook(() => again()).result.current).toMatchObject(DEFAULTS);
    });

    it('keeps working in memory when storage throws', async () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('quota');
        });

        const useDmToolsLayout = await load();

        const { result } = renderHook(() => useDmToolsLayout());

        act(() => result.current.setActiveTab('atmosphere'));

        expect(result.current.activeTab).toBe('atmosphere');
    });
});
