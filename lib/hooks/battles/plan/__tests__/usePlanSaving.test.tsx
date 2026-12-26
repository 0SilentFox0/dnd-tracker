// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import {
    newPlanTrigger,
    usePlanDraft,
} from '@/lib/hooks/battles/plan/usePlanDraft';
import { usePlanSaving } from '@/lib/hooks/battles/plan/usePlanSaving';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import type { PlanTrigger } from '@/types/battle/plan';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const plan = (label: string): PlanTrigger[] => [
    { ...newPlanTrigger('roundStart'), id: 't1', label },
];

const wrapper = ({ children }: { children: ReactNode }) => (
    <ConfirmProvider>{children}</ConfirmProvider>
);

describe('usePlanSaving', () => {
    afterEach(cleanup);

    it.each(['before', 'after'])(
        'a plan edited while its save runs stands on what that save stored (refetch %s the answer)',
        async (order) => {
            let land = (_: PlanTrigger[]) => {};

            const send = vi.fn(
                (_triggers: PlanTrigger[], _base: Record<string, string>) =>
                    new Promise<PlanTrigger[]>((resolve) => (land = resolve))
            );

            const view = renderHook(
                ({ initial }) => {
                    const draft = usePlanDraft(initial);

                    return { draft, save: usePlanSaving(draft, send) };
                },
                { initialProps: { initial: plan('a') }, wrapper }
            );

            const edit = (label: string) =>
                act(() =>
                    view.result.current.draft.set.update('t1', { label })
                );

            edit('b');

            let saving = Promise.resolve();

            act(() => {
                saving = view.result.current.save();
            });
            edit('c');

            const stored = send.mock.calls[0]![0];

            if (order === 'before') view.rerender({ initial: stored });

            await act(async () => {
                land(stored);
                await saving;
            });

            view.rerender({ initial: stored });

            expect(view.result.current.draft.serverChanged).toBe(false);
            expect(view.result.current.draft.triggers[0].label).toBe('c');

            act(() => void view.result.current.save());

            expect(send.mock.calls[1]![1]).toEqual({
                triggers: fieldFingerprint(stored),
            });
        }
    );
});
