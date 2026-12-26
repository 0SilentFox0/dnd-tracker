// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ submit: vi.fn(), upload: vi.fn() }));

vi.mock('@/lib/api/feedback', () => ({
    submitFeedback: api.submit,
    uploadFeedbackImage: api.upload,
}));

vi.mock('@/lib/hooks/common', () => ({ useUnsavedChangesGuard: vi.fn() }));

import { useFeedbackForm } from '@/lib/hooks/feedback';

const png = (size = 10) =>
    new File([new Uint8Array(size)], 'a.png', { type: 'image/png' });

const submitEvent = () =>
    ({
        preventDefault: vi.fn(),
    }) as unknown as React.FormEvent<HTMLFormElement>;

beforeEach(() => {
    api.submit.mockReset().mockResolvedValue({ id: 'f1' });
    api.upload.mockReset().mockResolvedValue('u/a.png');
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
});

describe('useFeedbackForm', () => {
    it('refuses an empty message', async () => {
        const { result } = renderHook(() => useFeedbackForm());

        await act(() => result.current.submit(submitEvent()));

        expect(result.current.state.notice).toBe('emptyError');
        expect(api.submit).not.toHaveBeenCalled();
    });

    it('rejects a wrong type and an oversized file without uploading', async () => {
        const { result } = renderHook(() => useFeedbackForm());

        await act(() =>
            result.current.images.add(
                new File(['x'], 'a.gif', { type: 'image/gif' })
            )
        );
        expect(result.current.state.notice).toBe('imageTypeError');

        await act(() => result.current.images.add(png(6 * 1024 * 1024)));
        expect(result.current.state.notice).toBe('imageSizeError');
        expect(api.upload).not.toHaveBeenCalled();
    });

    it('uploads an image, tags the message and sends the path', async () => {
        const { result } = renderHook(() => useFeedbackForm());

        await act(() => result.current.images.add(png()));

        expect(result.current.images.items).toHaveLength(1);
        expect(result.current.message.value).toContain('[Image #1]');

        await act(() => result.current.submit(submitEvent()));

        expect(api.submit).toHaveBeenCalledWith('[Image #1]', ['u/a.png']);
        expect(result.current.state.notice).toBe('success');
        expect(result.current.message.value).toBe('');
        expect(result.current.images.items).toHaveLength(0);
    });

    it('removing an image drops its tag and renumbers the rest', async () => {
        api.upload
            .mockResolvedValueOnce('u/a.png')
            .mockResolvedValueOnce('u/b.png');

        const { result } = renderHook(() => useFeedbackForm());

        await act(() => result.current.images.add(png()));
        await act(() => result.current.images.add(png()));
        act(() => result.current.images.remove(0));

        expect(result.current.images.items.map((i) => i.label)).toEqual([
            '[Image #1]',
        ]);
        expect(result.current.message.value).toContain('[Image #1]');
        expect(result.current.message.value).not.toContain('[Image #2]');
    });

    it('reports a failed submit and keeps the draft', async () => {
        api.submit.mockRejectedValue(new Error('x'));

        const { result } = renderHook(() => useFeedbackForm());

        act(() => result.current.message.set('hello'));
        await act(() => result.current.submit(submitEvent()));

        expect(result.current.state.notice).toBe('error');
        expect(result.current.message.value).toBe('hello');
    });
});
