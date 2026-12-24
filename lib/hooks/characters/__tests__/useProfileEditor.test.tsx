// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ dirty: false, confirm: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../useCharacterRoster', () => ({
    useCharacterRoster: () => ({ data: [] }),
}));
vi.mock('../useDmCharacterEditor', () => ({
    useDmCharacterEditor: () => ({
        dirty: h.dirty,
        form: {
            formData: { basicInfo: {} },
            abilityScores: { data: {} },
            skills: { data: {} },
        },
        dmActions: {},
    }),
}));

import { useProfileEditor } from '@/lib/hooks/characters/useProfileEditor';
import { ConfirmContext } from '@/lib/hooks/common/confirm-context';

const setup = (onDone: () => void) =>
    renderHook(
        () =>
            useProfileEditor({
                campaignId: 'c1',
                characterId: 'h1',
                classMode: { enabled: false } as never,
                hasChoices: false,
                onDone,
            }),
        {
            wrapper: ({ children }) => (
                <ConfirmContext.Provider value={h.confirm}>
                    {children}
                </ConfirmContext.Provider>
            ),
        }
    ).result;

describe('useProfileEditor cancel', () => {
    beforeEach(() => h.confirm.mockReset());
    afterEach(cleanup);

    it('closes an untouched editor without a question', async () => {
        h.dirty = false;

        const onDone = vi.fn();

        const result = setup(onDone);

        await act(() => result.current.cancel());

        expect(h.confirm).not.toHaveBeenCalled();
        expect(onDone).toHaveBeenCalledOnce();
    });

    it('asks about unsaved edits and stays when the answer is no', async () => {
        h.dirty = true;

        const onDone = vi.fn();

        const result = setup(onDone);

        h.confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        await act(() => result.current.cancel());
        expect(onDone).not.toHaveBeenCalled();

        await act(() => result.current.cancel());
        expect(onDone).toHaveBeenCalledOnce();
    });
});
