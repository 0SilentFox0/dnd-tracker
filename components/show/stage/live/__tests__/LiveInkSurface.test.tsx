// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LiveInkSurface } from '../LiveInkSurface';

afterEach(cleanup);

describe('LiveInkSurface', () => {
    it('pointer events become normalised begin/move/end calls', () => {
        const ink = { begin: vi.fn(), move: vi.fn(), end: vi.fn() };

        const { container } = render(<LiveInkSurface ink={ink} />);

        const el = container.firstElementChild as HTMLElement;

        el.getBoundingClientRect = () =>
            ({ left: 100, top: 50, width: 200, height: 100 }) as DOMRect;

        fireEvent.pointerMove(el, { clientX: 150, clientY: 75 });
        expect(ink.move).not.toHaveBeenCalled();

        fireEvent.pointerDown(el, { clientX: 100, clientY: 50 });
        fireEvent.pointerMove(el, { clientX: 200, clientY: 100 });
        fireEvent.pointerUp(el);
        fireEvent.pointerUp(el);

        expect(ink.begin).toHaveBeenCalledWith([0, 0]);
        expect(ink.move).toHaveBeenCalledWith([0.5, 0.5]);
        expect(ink.end).toHaveBeenCalledTimes(1);
    });

    it('ends an active stroke on unmount and ignores a second pointer', () => {
        const ink = { begin: vi.fn(), move: vi.fn(), end: vi.fn() };

        const { container, unmount } = render(<LiveInkSurface ink={ink} />);

        const el = container.firstElementChild as HTMLElement;

        fireEvent.pointerDown(el, { pointerId: 1 });
        fireEvent.pointerDown(el, { pointerId: 2 });
        fireEvent.pointerMove(el, { pointerId: 2, clientX: 5 });
        expect(ink.begin).toHaveBeenCalledTimes(1);
        expect(ink.move).not.toHaveBeenCalled();

        unmount();
        expect(ink.end).toHaveBeenCalledTimes(1);
    });
});
