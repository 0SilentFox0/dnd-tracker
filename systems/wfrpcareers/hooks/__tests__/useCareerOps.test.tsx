// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
vi.mock('@/systems/wfrpcareers/api/advancement', () => {
    const op = () => vi.fn(async () => ({ characteristics: {} }));

    return {
        setCharacterCareer: op(),
        advanceCharacterCareer: op(),
        revertCharacterCareer: op(),
        tickCharacterTrapping: op(),
    };
});

import { characterKeys } from '@/lib/hooks/characters/keys';
import { ConfirmContext } from '@/lib/hooks/common/confirm/context';
import { advanceCharacterCareer } from '@/systems/wfrpcareers/api/advancement';
import { useCareerOps } from '@/systems/wfrpcareers/hooks';

describe('useCareerOps', () => {
    it.each([
        ['setCareer', 'k1'],
        ['advanceCareer', undefined],
        ['revertCareer', undefined],
    ] as const)(
        '%s refreshes the hero lists that show the career',
        async (name, arg) => {
            const qc = new QueryClient();

            const heroes = characterKeys.list('c', 'all', false);

            qc.setQueryData(heroes, []);

            const { result } = renderHook(() => useCareerOps('c', 'ch'), {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={qc}>
                        {children}
                    </QueryClientProvider>
                ),
            });

            await act(async () => {
                await (result.current[name] as (a?: string) => Promise<unknown>)(
                    arg
                );
            });

            expect(qc.getQueryState(heroes)?.isInvalidated).toBe(true);
        }
    );

    it('a refusal is shown to the DM', async () => {
        vi.mocked(advanceCharacterCareer).mockRejectedValueOnce(
            new Error('Max tier')
        );

        const confirm = vi.fn(async () => true);

        const { result } = renderHook(() => useCareerOps('c', 'ch'), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={new QueryClient()}>
                    <ConfirmContext value={confirm}>{children}</ConfirmContext>
                </QueryClientProvider>
            ),
        });

        await act(async () => {
            await result.current.advanceCareer();
        });

        expect(confirm).toHaveBeenCalledWith(
            expect.objectContaining({ description: 'Max tier' })
        );
    });
});
