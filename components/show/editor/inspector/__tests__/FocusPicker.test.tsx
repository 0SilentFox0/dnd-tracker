// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FocusPicker } from '../FocusPicker';

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));

afterEach(cleanup);

const slide = { id: 's1', imageUrl: 'https://x/a.webp' };

describe('FocusPicker', () => {
    it('sets the point from the pointer position', () => {
        const onChange = vi.fn();

        render(
            <FocusPicker
                slide={slide}
                value={{ x: 0.5, y: 0.5 }}
                onChange={onChange}
            />
        );

        const el = screen.getByLabelText('showEditor.look.focus');

        el.getBoundingClientRect = () =>
            ({ left: 100, top: 50, width: 400, height: 200 }) as DOMRect;

        fireEvent.pointerDown(el, { clientX: 200, clientY: 200 });

        expect(onChange).toHaveBeenCalledWith({ x: 0.25, y: 0.75 });
    });

    it('moves by 0.05 on arrows and clamps at 1', () => {
        const onChange = vi.fn();

        render(
            <FocusPicker
                slide={slide}
                value={{ x: 0.98, y: 0.5 }}
                onChange={onChange}
            />
        );

        fireEvent.keyDown(screen.getByLabelText('showEditor.look.focus'), {
            key: 'ArrowRight',
        });

        expect(onChange).toHaveBeenCalledWith({ x: 1, y: 0.5 });
    });
});
