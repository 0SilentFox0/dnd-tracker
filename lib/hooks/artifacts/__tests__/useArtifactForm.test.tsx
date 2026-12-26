// @vitest-environment happy-dom
import type { FormEvent } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import {
    ArtifactRarity,
    ArtifactSlot,
} from '@/lib/constants/content/artifacts';
import { useArtifactForm } from '@/lib/hooks/artifacts/form';

const setup = (onSubmit: () => Promise<void>) =>
    renderHook(
        () =>
            useArtifactForm({
                initial: {
                    name: '',
                    description: '',
                    rarity: ArtifactRarity.COMMON,
                    slot: ArtifactSlot.ITEM,
                    icon: '',
                    setId: null,
                    abilities: [],
                },
                mode: 'create',
                onSubmit,
            }),
        { wrapper: ConfirmProvider }
    ).result;

const leaving = () => {
    const event = new Event('beforeunload', { cancelable: true });

    window.dispatchEvent(event);

    return event.defaultPrevented;
};

const submit = (result: ReturnType<typeof setup>) =>
    act(() =>
        result.current.actions.submit({
            preventDefault: () => {},
        } as FormEvent)
    );

afterEach(cleanup);

describe('useArtifactForm', () => {
    it('guards the edits and creates one artifact for two clicks', async () => {
        const onSubmit = vi.fn(async () => {});

        const result = setup(onSubmit);

        expect(leaving()).toBe(false);
        act(() => result.current.form.set('name', 'Ring'));
        expect(leaving()).toBe(true);

        await submit(result);
        await submit(result);

        expect(onSubmit).toHaveBeenCalledOnce();
        expect(result.current.status.isBusy).toBe(true);
        expect(leaving()).toBe(false);
    });

    it('a refused save can be repeated and the edits stay guarded', async () => {
        const onSubmit = vi
            .fn(async () => {})
            .mockRejectedValueOnce(new Error('offline'));

        const result = setup(onSubmit);

        act(() => result.current.form.set('name', 'Ring'));
        await submit(result);

        expect(result.current.status.isBusy).toBe(false);
        expect(leaving()).toBe(true);

        await submit(result);
        expect(onSubmit).toHaveBeenCalledTimes(2);
    });
});
