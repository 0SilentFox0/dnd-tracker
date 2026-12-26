// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    dirty: false,
    confirm: vi.fn(),
    submit: vi.fn(),
    saveGoals: vi.fn(),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignScales: () => [],
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/characters/useCharacterRoster', () => ({
    useCharacterRoster: () => ({ data: [] }),
}));
vi.mock('../useCharacterGoals', () => ({
    useCharacterGoals: () => ({ save: h.saveGoals, isPending: false }),
}));
vi.mock('../useDmCharacterEditor', () => ({
    useDmCharacterEditor: () => ({
        dirty: h.dirty,
        form: {
            formData: { basicInfo: {} },
            abilityScores: { data: {} },
            skills: { data: {} },
            actions: { handleSubmit: h.submit },
            status: { isLoading: false },
        },
        dmActions: {},
    }),
}));

import { useProfileEditor } from '@/lib/hooks/characters/editor/useProfileEditor';
import { KeptDraftsProvider, useKeptDraft } from '@/lib/hooks/common';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import type { CharacterSheet } from '@/types/characters/sheet';

const sheet = {
    viewer: { isDM: true, isOwner: false },
    story: {
        goals: [{ id: 'g1', text: 'Find him', status: 'active', author: 'dm' }],
    },
} as unknown as CharacterSheet;

const setup = (onDone: () => void) =>
    renderHook(
        () =>
            useProfileEditor({
                campaignId: 'c1',
                characterId: 'h1',
                classMode: { enabled: false } as never,
                sheet,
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

describe('useProfileEditor save with an open goal', () => {
    const event = () => ({ preventDefault: vi.fn() }) as never;

    beforeEach(() => {
        h.dirty = false;
        h.confirm.mockReset();
        h.submit.mockReset();
        h.saveGoals.mockReset().mockResolvedValue(true);
    });
    afterEach(cleanup);

    it('stores a goal typed but not confirmed, then the form', async () => {
        const result = setup(vi.fn());

        act(() =>
            result.current.goals.setDraft({ id: null, title: '', text: 'A horse' })
        );
        await act(() => result.current.submit(event()));

        expect(
            h.saveGoals.mock.calls[0][0].map((g: { text: string }) => g.text)
        ).toEqual(['Find him', 'A horse']);
        expect(h.submit).toHaveBeenCalledOnce();
        expect(result.current.goals.draft).toBeNull();
    });

    it('keeps the form open when the goal is not stored', async () => {
        h.saveGoals.mockResolvedValue(false);

        const result = setup(vi.fn());

        act(() =>
            result.current.goals.setDraft({ id: null, title: '', text: 'A horse' })
        );
        await act(() => result.current.submit(event()));

        expect(h.submit).not.toHaveBeenCalled();
        expect(result.current.goals.draft?.text).toBe('A horse');
    });

    it('a goal with only a title is not lost either', async () => {
        const result = setup(vi.fn());

        act(() =>
            result.current.goals.setDraft({ id: null, title: 'Horse', text: '' })
        );
        await act(() => result.current.submit(event()));

        expect(h.saveGoals.mock.calls[0][0][1]).toMatchObject({ text: 'Horse' });
    });

    it('an opened but unchanged goal sends nothing', async () => {
        const result = setup(vi.fn());

        act(() =>
            result.current.goals.setDraft({
                id: 'g1',
                title: '',
                text: 'Find him',
            })
        );
        await act(() => result.current.submit(event()));

        expect(h.saveGoals).not.toHaveBeenCalled();
        expect(h.submit).toHaveBeenCalledOnce();
    });

    it('asks before cancel drops a typed goal', async () => {
        const onDone = vi.fn();

        const result = setup(onDone);

        act(() =>
            result.current.goals.setDraft({ id: null, title: '', text: 'A horse' })
        );
        h.confirm.mockResolvedValueOnce(false);
        await act(() => result.current.cancel());

        expect(h.confirm).toHaveBeenCalledOnce();
        expect(onDone).not.toHaveBeenCalled();
    });
});

describe('useProfileEditor with picks of another tab', () => {
    afterEach(cleanup);

    it('neither save nor cancel drops them without a question', async () => {
        h.dirty = false;
        h.submit.mockReset();
        h.confirm.mockReset().mockResolvedValue(false);

        const onDone = vi.fn();

        const { result } = renderHook(
            () => ({
                editor: useProfileEditor({
                    campaignId: 'c1',
                    characterId: 'h1',
                    classMode: { enabled: false } as never,
                    sheet,
                    onDone,
                }),
                pick: useKeptDraft('choices', '', (d) => d !== '')[1],
            }),
            {
                wrapper: ({ children }) => (
                    <ConfirmContext.Provider value={h.confirm}>
                        <KeptDraftsProvider>{children}</KeptDraftsProvider>
                    </ConfirmContext.Provider>
                ),
            }
        );

        const submit = () =>
            result.current.editor.submit({ preventDefault: vi.fn() } as never);

        act(() => result.current.pick(() => 'drow'));
        await act(() => result.current.editor.cancel());
        await act(submit);
        expect(h.confirm).toHaveBeenCalledTimes(2);
        expect(onDone).not.toHaveBeenCalled();
        expect(h.submit).not.toHaveBeenCalled();

        h.confirm.mockResolvedValue(true);
        await act(submit);
        expect(h.submit).toHaveBeenCalledOnce();
    });
});
