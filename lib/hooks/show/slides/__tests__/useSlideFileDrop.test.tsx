// @vitest-environment happy-dom
import type { DragEvent } from 'react';
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useSlideFileDrop } from '../useSlideFileDrop';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/media/show';

vi.mock('next-intl', () => ({
    useTranslations: () => (key: string, v?: object) =>
        v ? `${key}:${JSON.stringify(v)}` : key,
}));

const png = (n: string) => new File(['x'], n, { type: 'image/png' });

const evt = (types: string[], files: File[] = []) =>
    ({
        dataTransfer: { types, files },
        preventDefault: vi.fn(),
    }) as unknown as DragEvent;

function setup(count = 0, busy = false) {
    const addFiles = vi.fn();

    const notify = vi.fn();

    const hook = renderHook(() =>
        useSlideFileDrop({ count, busy, addFiles, notify })
    );

    return { ...hook, addFiles, notify };
}

describe('useSlideFileDrop', () => {
    afterEach(cleanup);

    it('ignores a picture of the page itself, which Chrome also hands over as a file', () => {
        const { result, addFiles } = setup();

        const { handlers } = result.current;

        fireEvent.dragStart(document.body);
        act(() => handlers.onDragEnter(evt(['text/html', 'Files'])));
        expect(result.current.over).toBe(false);

        const drop = evt(['text/html', 'Files'], [png('a.png')]);

        act(() => handlers.onDrop(drop));
        expect(addFiles).not.toHaveBeenCalled();
        expect(drop.preventDefault).not.toHaveBeenCalled();

        fireEvent.dragEnd(document.body);
        act(() => handlers.onDrop(evt(['Files'], [png('b.png')])));
        expect(addFiles).toHaveBeenCalledOnce();
    });

    it('ignores drags without files', () => {
        const { result, addFiles } = setup();

        act(() => result.current.handlers.onDragEnter(evt(['text/plain'])));
        expect(result.current.over).toBe(false);

        const drop = evt(['text/plain']);

        act(() => result.current.handlers.onDrop(drop));
        expect(drop.preventDefault).not.toHaveBeenCalled();
        expect(addFiles).not.toHaveBeenCalled();
    });

    it('keeps over true across nested enter/leave', () => {
        const { result } = setup();

        const { handlers } = result.current;

        act(() => handlers.onDragEnter(evt(['Files'])));
        act(() => handlers.onDragEnter(evt(['Files'])));
        act(() => handlers.onDragLeave(evt(['Files'])));
        expect(result.current.over).toBe(true);

        act(() => handlers.onDragLeave(evt(['Files'])));
        expect(result.current.over).toBe(false);
    });

    it('ignores drops and highlighting while an upload is in progress', () => {
        const { result, addFiles } = setup(0, true);

        act(() => result.current.handlers.onDragEnter(evt(['Files'])));
        expect(result.current.over).toBe(false);

        act(() =>
            result.current.handlers.onDrop(evt(['Files'], [png('a.png')]))
        );
        expect(addFiles).not.toHaveBeenCalled();
    });

    it('drops only images', () => {
        const { result, addFiles, notify } = setup();

        const a = png('a.png');

        act(() =>
            result.current.handlers.onDrop(
                evt(
                    ['Files'],
                    [a, new File(['x'], 'n.txt', { type: 'text/plain' })]
                )
            )
        );
        expect(addFiles).toHaveBeenCalledWith([a]);
        expect(notify).not.toHaveBeenCalled();
        expect(result.current.over).toBe(false);
    });

    it('cuts at the deck limit and notifies', () => {
        const { result, addFiles, notify } = setup(MAX_SLIDES_PER_DECK - 1);

        act(() =>
            result.current.handlers.onDrop(
                evt(['Files'], [png('a.png'), png('b.png')])
            )
        );
        expect(addFiles).toHaveBeenCalledWith([expect.any(File)]);
        expect(addFiles.mock.calls[0][0]).toHaveLength(1);
        expect(notify).toHaveBeenCalledWith(
            expect.stringContaining('addSlides.partial')
        );
    });
});
