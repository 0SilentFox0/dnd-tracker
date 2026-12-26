// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { characterKeys } from '../keys';

import {
    useEditResources,
    useRest,
} from '@/lib/hooks/characters/play/useOutOfCombat';

vi.mock('@/lib/api/characters', () => ({
    patchResources: vi.fn(async () => ({})),
    postRest: vi.fn(async () => ({ gameMinutes: 1 })),
}));

function setup<T>(hook: () => T) {
    const client = new QueryClient();

    const invalidated: unknown[] = [];

    vi.spyOn(client, 'invalidateQueries').mockImplementation(async (filter) => {
        invalidated.push(filter?.queryKey);
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { invalidated, hook: renderHook(hook, { wrapper }) };
}

describe('writes of hero resources refresh the item cards', () => {
    it('an edit of the charges', async () => {
        const { hook, invalidated } = setup(() => useEditResources('c1', 'h1'));

        await act(() => hook.result.current.mutateOk({} as never));

        expect(invalidated).toContainEqual(characterKeys.stash('c1', 'h1'));
    });

    it('a rest of the party', async () => {
        const { hook, invalidated } = setup(() => useRest('c1'));

        await act(() => hook.result.current.mutateOk({} as never));

        expect(invalidated).toContainEqual(characterKeys.stashes('c1'));
    });
});
