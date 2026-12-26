// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { enemyPageKeys, locationPageKeys, worldKeys } from '../../keys';
import { useLocationPageDraft } from '../useLocationPageDraft';

import { ApiError } from '@/lib/api/client';
import {
    getLocationPage,
    saveEnemyPage,
    saveLocationPage,
} from '@/lib/api/world';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import type {
    LocationPage,
    LocationPageResponse,
} from '@/types/campaign/world-location';

vi.mock('@/lib/hooks/common/confirm/useUnsavedChangesGuard', () => ({
    useUnsavedChangesGuard: vi.fn(),
}));
vi.mock('@/lib/api/world', () => ({
    getLocationPage: vi.fn(),
    saveLocationPage: vi.fn(),
    getEnemyPage: vi.fn(),
    saveEnemyPage: vi.fn(),
}));

const doc = (text: string) => ({
    type: 'doc' as const,
    content: [
        {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text }],
        },
    ],
});

const page = (over: Partial<LocationPage> = {}): LocationPage => ({
    markerId: 'k1',
    bannerUrl: null,
    gallery: [],
    kind: null,
    lore: doc('a'),
    facts: { tags: [], fields: [], text: doc('') },
    inside: doc(''),
    battleIds: [],
    trackIds: [],
    version: 1,
    ...over,
});

const response = (canEdit = true, over: Partial<LocationPage> = {}) =>
    ({ page: page(over), canEdit }) as LocationPageResponse;

const setup = (
    res: LocationPageResponse,
    client = new QueryClient(),
    enemy = false
) => {
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return renderHook(
        () =>
            useLocationPageDraft({
                campaignId: 'c1',
                subject: { kind: enemy ? 'enemy' : 'marker', id: 'k1' },
                response: res,
            }),
        { wrapper }
    );
};

const conflict = () =>
    new ApiError('conflict', 409, '/x', { issues: { currentVersion: 4 } });

describe('useLocationPageDraft', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(saveLocationPage).mockImplementation(async (_c, _m, body) =>
            response(true, { version: body.expectedVersion + 1 })
        );
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('debounces edits into one save with expectedVersion', async () => {
        const { result } = setup(response());

        act(() => result.current.edit({ lore: doc('b') }));
        act(() => result.current.edit({ kind: 'city' }));

        expect(result.current.status.state).toBe('dirty');
        expect(saveLocationPage).not.toHaveBeenCalled();

        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(saveLocationPage).toHaveBeenCalledOnce();
        expect(saveLocationPage).toHaveBeenCalledWith('c1', 'k1', {
            expectedVersion: 1,
            lore: doc('b'),
            kind: 'city',
        });
        expect(result.current.status.state).toBe('saved');
    });

    it('saves facts and gallery in one request and keeps collected in the cache', async () => {
        const client = new QueryClient();

        const collected = { childMap: null, markers: [], quests: [] };

        client.setQueryData(locationPageKeys.detail('c1', 'k1'), {
            ...response(),
            collected,
        });

        const { result } = setup(response(), client);

        const facts = { tags: ['a'], fields: [], text: doc('x') };

        act(() => result.current.edit({ facts }));
        act(() => result.current.edit({ gallery: ['/u/1.webp'] }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(saveLocationPage).toHaveBeenCalledOnce();
        expect(saveLocationPage).toHaveBeenCalledWith('c1', 'k1', {
            expectedVersion: 1,
            facts,
            gallery: ['/u/1.webp'],
        });
        expect(
            client.getQueryData<LocationPageResponse>(
                locationPageKeys.detail('c1', 'k1')
            )?.collected
        ).toEqual(collected);
    });

    it('a saved banner shows on the cached map of the editor at once', async () => {
        const client = new QueryClient();

        const other = { id: 'k2', bannerUrl: '/u/other.webp' };

        const key = worldKeys.map('c1', 'root');

        client.setQueryData(key, { markers: [{ id: 'k1' }, other] });
        vi.mocked(saveLocationPage).mockResolvedValue({
            page: page({ version: 2, bannerUrl: '/u/new.webp' }),
            canEdit: true,
        });

        const { result } = setup(response(), client);

        act(() => result.current.edit({ bannerUrl: '/u/new.webp' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(client.getQueryData(key)).toEqual({
            markers: [{ id: 'k1', bannerUrl: '/u/new.webp' }, other],
        });
    });

    it('sends the next save with the bumped version', async () => {
        const { result } = setup(response());

        act(() => result.current.edit({ kind: 'a' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));
        act(() => result.current.edit({ kind: 'b' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(vi.mocked(saveLocationPage).mock.calls[1][2]).toEqual({
            expectedVersion: 2,
            kind: 'b',
        });
    });

    it('surfaces a conflict and stops autosaving', async () => {
        vi.mocked(saveLocationPage).mockRejectedValueOnce(conflict());

        const { result } = setup(response());

        act(() => result.current.edit({ kind: 'a' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(result.current.status.state).toBe('conflict');

        act(() => result.current.edit({ kind: 'b' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(saveLocationPage).toHaveBeenCalledOnce();
        expect(result.current.status.state).toBe('conflict');
        expect(result.current.values.kind).toBe('b');
    });

    it('reload replaces local values with the server page and clears the conflict', async () => {
        vi.mocked(saveLocationPage).mockRejectedValueOnce(conflict());
        vi.mocked(getLocationPage).mockResolvedValue(
            response(true, { version: 4, kind: 'server' })
        );

        const { result } = setup(response());

        act(() => result.current.edit({ kind: 'mine' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));
        await act(() => result.current.actions.reload());

        expect(result.current.status.state).toBe('saved');
        expect(result.current.values.kind).toBe('server');

        act(() => result.current.edit({ kind: 'next' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(vi.mocked(saveLocationPage).mock.calls[1][2]).toMatchObject({
            expectedVersion: 4,
        });
    });

    it('keeps the edit and reports an error on a failed save', async () => {
        vi.mocked(saveLocationPage).mockRejectedValueOnce(
            new ApiError('boom', 500, '/x')
        );

        const { result } = setup(response());

        act(() => result.current.edit({ kind: 'a' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(result.current.status.state).toBe('error');

        await act(() => result.current.actions.flush());

        expect(vi.mocked(saveLocationPage).mock.calls[1][2]).toMatchObject({
            kind: 'a',
        });
        expect(result.current.status.state).toBe('saved');
    });

    it('is read-only for players: edits are ignored and nothing is saved', async () => {
        const { result } = setup(response(false));

        act(() => result.current.edit({ lore: doc('hack') }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(result.current.status.readOnly).toBe(true);
        expect(result.current.status.state).toBe('saved');
        expect(result.current.values.lore).toEqual(doc('a'));
        expect(saveLocationPage).not.toHaveBeenCalled();
    });

    it('saves an enemy page through the enemy endpoint and its own query key', async () => {
        vi.useFakeTimers();

        const client = new QueryClient();

        vi.mocked(saveEnemyPage).mockResolvedValue({
            page: page({ version: 2 }),
            canEdit: true,
        });

        client.setQueryData(enemyPageKeys.detail('c1', 'k1'), response());

        const { result } = setup(response(), client, true);

        act(() => result.current.edit({ kind: 'city' }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS + 10));

        expect(saveEnemyPage).toHaveBeenCalledWith('c1', 'k1', {
            expectedVersion: 1,
            kind: 'city',
        });
        expect(saveLocationPage).not.toHaveBeenCalled();
        expect(
            client.getQueryData<LocationPageResponse>(
                enemyPageKeys.detail('c1', 'k1')
            )?.page.version
        ).toBe(2);
        expect(
            client.getQueryData(locationPageKeys.detail('c1', 'k1'))
        ).toBeUndefined();
        vi.useRealTimers();
    });
});
