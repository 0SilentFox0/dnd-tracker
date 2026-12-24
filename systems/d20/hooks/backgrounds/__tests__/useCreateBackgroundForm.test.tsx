// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ mutate: vi.fn() }));

vi.mock('../useBackgrounds', () => ({
    useCreateBackground: () => ({ mutate: mocks.mutate, isPending: false }),
}));

import { useCreateBackgroundForm } from '../useCreateBackgroundForm';

describe('useCreateBackgroundForm', () => {
    it('cannot submit with a blank name', () => {
        const { result } = renderHook(() =>
            useCreateBackgroundForm('c1', vi.fn())
        );

        expect(result.current.status.canSubmit).toBe(false);

        act(() => result.current.form.patch({ name: '  ' }));

        expect(result.current.status.canSubmit).toBe(false);
    });

    it('submits a trimmed name and reports the created background', () => {
        const onCreated = vi.fn();

        mocks.mutate.mockImplementation((_data, opts) =>
            opts.onSuccess({ id: 'new-bg' })
        );

        const { result } = renderHook(() =>
            useCreateBackgroundForm('c1', onCreated)
        );

        act(() =>
            result.current.form.patch({
                name: ' Sage ',
                skillProficiencies: ['arcana'],
            })
        );

        act(() => result.current.actions.submit());

        expect(mocks.mutate.mock.calls[0][0]).toMatchObject({
            name: 'Sage',
            skillProficiencies: ['arcana'],
            choices: [],
        });

        expect(onCreated).toHaveBeenCalledWith({ id: 'new-bg' });

        expect(result.current.form.data.name).toBe('');
    });
});
