// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { defaultNestedMode, useNestedEntryMode } from '../useNestedEntryMode';

import { getTerrainScene } from '@/lib/api/terrain';

vi.mock('@/lib/api/terrain', () => ({ getTerrainScene: vi.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
});

describe('defaultNestedMode', () => {
    it.each([
        ['city', 'location'],
        ['village', 'location'],
        ['castle', 'location'],
        ['dungeon', 'world'],
        [null, 'world'],
        [undefined, 'world'],
    ])('icon %s -> %s', (icon, mode) => {
        expect(defaultNestedMode(icon)).toBe(mode);
    });
});

describe('useNestedEntryMode', () => {
    it('a root map is always world and shows no toggle', () => {
        const { result } = renderHook(() => useNestedEntryMode({ campaignId: 'c', nested: false, parentIcon: 'city' }), { wrapper });

        expect(result.current).toMatchObject({ mode: 'world', showToggle: false });
        expect(getTerrainScene).not.toHaveBeenCalled();
    });

    it('a new nested map defaults by the parent marker icon and follows the user choice', () => {
        const { result } = renderHook(() => useNestedEntryMode({ campaignId: 'c', nested: true, parentIcon: 'city' }), { wrapper });

        expect(result.current).toMatchObject({ mode: 'location', showToggle: true });

        act(() => result.current.setMode('world'));

        expect(result.current.mode).toBe('world');
    });

    it('a nested map under a zone defaults to region', () => {
        const { result } = renderHook(() => useNestedEntryMode({ campaignId: 'c', nested: true, parentIcon: null }), { wrapper });

        expect(result.current.mode).toBe('world');
    });

    it('a saved scene wins over the choice and the icon and hides the toggle', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: { mode: 'world' }, sceneVersion: 2 } as never);

        const { result } = renderHook(() => useNestedEntryMode({ campaignId: 'c', nested: true, mapId: 'm1', parentIcon: 'city' }), {
            wrapper,
        });

        await waitFor(() => expect(result.current.showToggle).toBe(false));

        expect(result.current.mode).toBe('world');
    });

    it('a saved settlement scene stays a settlement under a zone marker', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: { mode: 'location' }, sceneVersion: 1 } as never);

        const { result } = renderHook(() => useNestedEntryMode({ campaignId: 'c', nested: true, mapId: 'm1', parentIcon: null }), {
            wrapper,
        });

        await waitFor(() => expect(result.current.mode).toBe('location'));

        expect(result.current.showToggle).toBe(false);
    });
});
