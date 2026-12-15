// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const del = vi.hoisted(() => vi.fn());

vi.mock('../useCharacters', () => ({
    useCharacters: () => ({ data: [{ id: 'a', name: 'Ann' }] }),
    useDeleteAllCharacters: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteCharacter: () => ({ mutateAsync: del }),
    useLevelUpCharacter: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { useDmCharactersPage } from '../useDmCharactersPage';

import { ConfirmContext } from '@/lib/hooks/common/confirm-context';
import type { CharacterListItem } from '@/types/characters';

const character = { id: 'a', name: 'Ann' } as CharacterListItem;

const run = async (outcome: 'ok' | 'fail') => {
    del.mockImplementation(() =>
        outcome === 'ok' ? Promise.resolve() : Promise.reject(new Error('x'))
    );

    const { result } = renderHook(() => useDmCharactersPage('c1'), {
        wrapper: ({ children }) => (
            <ConfirmContext.Provider
                value={
                    ((opts: { onConfirm?: () => Promise<void> }) =>
                        opts.onConfirm?.().then(() => true)) as never
                }
            >
                {children}
            </ConfirmContext.Provider>
        ),
    });

    await act(async () => {
        await result.current.actions.confirmDelete(character)?.catch(() => {});
    });

    return result;
};

describe('useDmCharactersPage delete fade', () => {
    it('keeps the character leaving after a successful delete', async () => {
        const result = await run('ok');

        expect(result.current.status.leavingIds.has('a')).toBe(true);
    });

    it('restores the character when delete fails', async () => {
        const result = await run('fail');

        expect(result.current.status.leavingIds.has('a')).toBe(false);
    });
});
