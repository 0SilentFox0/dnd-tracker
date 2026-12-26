// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useNotesPanel } from '../useNotesPanel';

const create = vi.hoisted(() => vi.fn(async () => true));

vi.mock('../useWorldNotes', () => ({
    useWorldNotes: () => ({
        create: { mutateOk: create, isPending: false },
        update: { mutateOk: vi.fn() },
        remove: { mutateOk: vi.fn() },
    }),
}));
vi.mock('@/lib/hooks/common', () => ({
    useConfirm: () => vi.fn(),
    useUnsavedChangesGuard: vi.fn(),
}));

const setup = () =>
    renderHook(
        (markerId: string) =>
            useNotesPanel({
                campaignId: 'c1',
                mapId: 'm1',
                markerId,
                notes: [],
                heroes: [],
                isDM: true,
            }),
        { initialProps: 'a' }
    );

describe('useNotesPanel', () => {
    it('a typed draft stays with its marker', () => {
        const { result, rerender } = setup();

        act(() => result.current.setText('for a'));
        rerender('b');

        expect([result.current.text, result.current.canSubmit]).toEqual([
            '',
            false,
        ]);

        rerender('a');

        expect(result.current.text).toBe('for a');
    });

    it('a save clears what was sent and nothing typed meanwhile', async () => {
        const { result, rerender } = setup();

        act(() => result.current.setText('one'));

        let run = Promise.resolve();

        act(() => {
            run = result.current.submit();
        });
        act(() => result.current.setText('one and two'));
        await act(() => run);

        expect(result.current.text).toBe('one and two');

        await act(() => result.current.submit());
        rerender('a');

        expect(result.current.text).toBe('');
    });
});
