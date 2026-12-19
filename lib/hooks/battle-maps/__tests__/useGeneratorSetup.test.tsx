// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useGeneratedMapSave } from '../useGeneratedMapSave';
import { useGeneratorSetup } from '../useGeneratorSetup';

const notify = vi.fn();

vi.mock('../useGeneratedMapSave', () => ({ useGeneratedMapSave: vi.fn() }));
vi.mock('@/lib/hooks/common', () => ({ useNotify: () => notify }));
vi.mock('next-intl', () => ({
    useTranslations: () => (k: string, v?: Record<string, unknown>) =>
        v ? `${k}:${JSON.stringify(v)}` : k,
}));

const save = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGeneratedMapSave).mockReturnValue({ save, isPending: false });
    save.mockResolvedValue({ brief: { id: 'm9' }, bakeError: null });
});

describe('useGeneratorSetup', () => {
    it('saves the draft with a localised name and reports the new map', async () => {
        const onSaved = vi.fn();

        const { result } = renderHook(() => useGeneratorSetup('c1', onSaved));

        await act(() => result.current.accept.run());

        expect(save).toHaveBeenCalledTimes(1);
        expect(save).toHaveBeenCalledWith(
            expect.objectContaining({
                scene: result.current.generator.draft.scene,
                dims: result.current.generator.size.dims,
                name: expect.stringContaining('generator.mapName'),
            })
        );
        expect(onSaved).toHaveBeenCalledWith('m9');
    });

    it('keeps the map but tells the DM when the bake failed', async () => {
        save.mockResolvedValue({ brief: { id: 'm9' }, bakeError: 'too-large' });

        const onSaved = vi.fn();

        const { result } = renderHook(() => useGeneratorSetup('c1', onSaved));

        await act(() => result.current.accept.run());

        expect(notify).toHaveBeenCalledWith('editor.art.bakeFailed.too-large');
        expect(onSaved).toHaveBeenCalledWith('m9');
    });

    it('notifies and does not report when saving fails', async () => {
        save.mockRejectedValue(new Error('boom'));

        const onSaved = vi.fn();

        const { result } = renderHook(() => useGeneratorSetup('c1', onSaved));

        await act(() => result.current.accept.run());

        expect(notify).toHaveBeenCalled();
        expect(onSaved).not.toHaveBeenCalled();
    });

    it('does nothing without a scene', async () => {
        const { result } = renderHook(() => useGeneratorSetup('c1', vi.fn()));

        act(() => result.current.generator.actions.setDims({ cols: 3 }));

        await act(() => result.current.accept.run());

        expect(save).not.toHaveBeenCalled();
    });
});

describe('useGeneratorSetup initial size', () => {
    it('starts from the given map size instead of the generator default', () => {
        const { result } = renderHook(() =>
            useGeneratorSetup('c1', vi.fn(), { cols: 20, rows: 12 })
        );

        expect(result.current.generator.size.dims).toMatchObject({
            cols: 20,
            rows: 12,
        });
    });
});
