// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import { useContentSave } from '@/lib/hooks/common';
import { editPatch } from '@/lib/utils/content/edit-patch';

const seed = { name: 'Fighter', die: 8, caster: 'none', list: 'a' };

const groups = [['caster', 'list']];

const patch = () =>
    editPatch({
        before: seed,
        after: { ...seed, die: 10, caster: 'full' },
        stored: seed,
        groups,
    });

const conflict = (field: string) =>
    new ApiError('changed', 409, '/x', {
        error: 'changed',
        issues: [{ path: [field], current: 'now', pathLabel: field }],
    });

const wrapper = ({ children }: { children: ReactNode }) => (
    <ConfirmProvider>{children}</ConfirmProvider>
);

async function run(field: string, answer: string) {
    const send = vi
        .fn()
        .mockRejectedValueOnce(conflict(field))
        .mockResolvedValue('stored');

    const { result } = renderHook(() => useContentSave(), { wrapper });

    let done!: Promise<unknown>;

    await act(async () => {
        done = result.current(patch(), send, groups);
    });
    await act(async () => {
        fireEvent.click(await screen.findByRole('button', { name: answer }));
    });

    return { send, result: await done };
}

describe('useContentSave', () => {
    afterEach(cleanup);

    it('keep mine sends the edit again over the stored values', async () => {
        const { send, result } = await run('die', 'common.confirm.mine');

        expect(send).toHaveBeenLastCalledWith(
            expect.objectContaining({
                die: 10,
                _base: expect.objectContaining({ die: 'now' }),
            })
        );
        expect(result).toEqual({ saved: 'stored' });
    });

    it('keep theirs drops the field with its group and saves the rest', async () => {
        const { send } = await run('list', 'common.confirm.theirs');

        expect(send).toHaveBeenLastCalledWith({
            die: 10,
            _base: { die: expect.any(String) },
        });
    });

    it('passes any other failure on', async () => {
        const { result } = renderHook(() => useContentSave(), { wrapper });

        const taken = new ApiError('taken', 409, '/x', { error: 'taken' });

        await expect(
            result.current(patch(), () => Promise.reject(taken))
        ).rejects.toBe(taken);
    });
});
