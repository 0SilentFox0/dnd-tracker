// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useRulesForm } from '@/lib/hooks/rules-form/useRulesForm';

const mutateAsync = vi.fn(async () => ({}));

const server = { conditions: { custom: [] }, customMechanics: { list: [] } };

vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: server }),
    useUpdateCampaignRules: () => ({ mutateAsync, isPending: false }),
}));
vi.mock('@/lib/hooks/common', () => ({
    useNotify: () => vi.fn(),
    useUnsavedChangesGuard: () => undefined,
    useContentSave: () => async (body: object, send: (b: object) => unknown) => ({
        saved: await send(body),
    }),
}));

const mechanic = (name: string) => ({
    id: 'm',
    name,
    enabled: true,
    appliesTo: 'all' as const,
    ability: {
        id: 'm',
        name: name || 'm',
        trigger: { event: 'passive' as const },
        effects: [{ kind: 'note' as const, text: 'x' }],
    },
});

describe('useRulesForm with a broken mechanic', () => {
    it('does not save while the mechanic is invalid', async () => {
        const hook = renderHook(() => useRulesForm('c'));

        act(() =>
            hook.result.current.form!.set('customMechanics', {
                list: [mechanic('')],
            })
        );

        expect(hook.result.current.isInvalid).toBe(true);

        await act(async () => {
            expect(await hook.result.current.save()).toBe(false);
        });

        expect(mutateAsync).not.toHaveBeenCalled();

        act(() =>
            hook.result.current.form!.set('customMechanics', {
                list: [mechanic('A')],
            })
        );

        expect(hook.result.current.isInvalid).toBe(false);
    });
});
