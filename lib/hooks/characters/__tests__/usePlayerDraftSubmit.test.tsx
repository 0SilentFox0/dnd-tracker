// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { usePlayerDraftSubmit } from '../usePlayerDraftSubmit';

import { createDraft } from '@/lib/api/characters';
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
});
