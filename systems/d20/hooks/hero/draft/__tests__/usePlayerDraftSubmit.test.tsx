// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type PlayerDraftSubmitOptions,
    usePlayerDraftSubmit,
} from '../usePlayerDraftSubmit';

import { createDraft, updateDraft } from '@/lib/api/characters';
import { ApiError } from '@/lib/api/client';
import { characterKeys } from '@/lib/hooks/characters';
import {
    elf,
    refs,
    rogue,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import type { DraftInput } from '@/types/characters';

vi.mock('@/lib/api/characters', () => ({
    createDraft: vi.fn(() => Promise.resolve({})),
    updateDraft: vi.fn(() => Promise.resolve({})),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

const values = { name: 'Aria', race: 'Elf', class: 'Mage' } as DraftInput;

beforeEach(() => {
    vi.clearAllMocks();
});

describe('usePlayerDraftSubmit', () => {
    it('sends a complete quiz only', async () => {
        const { result } = renderHook(
            () =>
                usePlayerDraftSubmit({
                    campaignId: 'c1',
                    values,
                    classBased: false,
                }),
            { wrapper }
        );

        act(() => result.current.run(undefined, false));
        expect(result.current.error).toBe('characters.draft.choicesIncomplete');
        expect(createDraft).not.toHaveBeenCalled();

        act(() => result.current.run());
        await waitFor(() => expect(createDraft).toHaveBeenCalledTimes(1));
        expect(result.current.error).toBeNull();
    });

    it('sends only the skills the class gives', async () => {
        const thief = {
            ...rogue,
            features: [],
            skillChoices: { count: 2, from: ['stealth' as const] },
        };

        const { result } = renderHook(
            () =>
                usePlayerDraftSubmit({
                    campaignId: 'c1',
                    values: {
                        ...values,
                        classId: thief.id,
                        classSkills: ['stealth', 'arcana'],
                    },
                    classBased: true,
                }),
            { wrapper }
        );

        act(() =>
            result.current.run({
                ...refs,
                race: null,
                classesById: { [thief.id]: thief },
            })
        );

        await waitFor(() =>
            expect(createDraft).toHaveBeenCalledWith(
                'c1',
                expect.objectContaining({ classSkills: ['stealth'] })
            )
        );
    });

    const setup = (over: Partial<PlayerDraftSubmitOptions> = {}) => {
        const client = new QueryClient();

        const invalidated = vi.spyOn(client, 'invalidateQueries');

        const { result } = renderHook(
            () =>
                usePlayerDraftSubmit({
                    campaignId: 'c1',
                    values,
                    classBased: false,
                    ...over,
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={client}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );

        return { result, invalidated };
    };

    it('a hero without a race is not sent', () => {
        const { result } = setup({ values: { ...values, race: '' } });

        act(() => result.current.run());

        expect(result.current.error).toBe('characters.draft.raceRequired');
        expect(createDraft).not.toHaveBeenCalled();
    });

    it('a known hero is updated and its sheets are read again', async () => {
        const { result, invalidated } = setup({
            characterId: 'h1',
            values: { ...values, alignment: '', background: '' } as DraftInput,
        });

        act(() => result.current.run());
        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        expect(createDraft).not.toHaveBeenCalled();
        expect(updateDraft).toHaveBeenCalledWith(
            'c1',
            'h1',
            expect.objectContaining({
                alignment: undefined,
                background: undefined,
            })
        );
        expect(invalidated).toHaveBeenCalledWith({
            queryKey: characterKeys.sheet('c1'),
        });
    });

    it('open choices are marked and nothing is sent', () => {
        const { result } = setup();

        act(() => result.current.run({ ...refs, race: elf, classesById: {} }));

        expect(createDraft).not.toHaveBeenCalled();
        expect(result.current.error).toBe('characters.draft.choicesIncomplete');
        expect(result.current.choiceIssues.length).toBeGreaterThan(0);
        expect(result.current.choiceIssues[0].message).toContain(
            'choices.validation.incomplete'
        );

        act(() => result.current.clearIssues());
        expect(result.current.choiceIssues).toEqual([]);
        expect(result.current.error).toBeNull();
    });

    it('issues of a refused hero are shown, a retry clears them', async () => {
        const issue = (code: string) => ({
            code,
            path: 'choices.race',
            message: code,
        });

        vi.mocked(createDraft).mockRejectedValueOnce(
            new ApiError('Refused', 400, '/draft', {
                issues: [issue('CHOICE_INCOMPLETE'), issue('OTHER')],
            })
        );

        const { result, invalidated } = setup();

        act(() => result.current.run());
        await waitFor(() => expect(result.current.error).toBe('Refused'));

        expect(result.current.choiceIssues.map((i) => i.message)).toEqual([
            expect.stringContaining('choices.validation.incomplete'),
            'OTHER',
        ]);
        expect(invalidated).not.toHaveBeenCalled();

        act(() => result.current.run());
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.choiceIssues).toEqual([]);
        expect(result.current.error).toBeNull();
    });
});
