// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { usePlayerDraftSubmit } from '../usePlayerDraftSubmit';

import { createDraft } from '@/lib/api/characters';
import {
    refs,
    rogue,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import type { DraftInput } from '@/types/characters';

vi.mock('@/lib/api/characters', () => ({
    createDraft: vi.fn(() => Promise.resolve({})),
    updateDraft: vi.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

const values = { name: 'Aria', race: 'Elf', class: 'Mage' } as DraftInput;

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
        vi.mocked(createDraft).mockClear();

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
});
