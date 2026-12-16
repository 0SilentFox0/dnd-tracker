// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideLookSection } from '../SlideLookSection';

import type { Slide } from '@/types/show';

vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));

afterEach(cleanup);

const image: Slide = { id: 's1', imageUrl: 'https://x/a.webp' };

const radio = (name: string) => screen.getByRole('radio', { name });

describe('SlideLookSection', () => {
    it('renders nothing for text and puzzle slides', () => {
        const { container, rerender } = render(
            <SlideLookSection
                slide={{ id: 's', kind: 'text', text: 'x' }}
                dispatch={vi.fn()}
            />
        );

        expect(container.innerHTML).toBe('');

        rerender(
            <SlideLookSection
                slide={{
                    id: 'p',
                    kind: 'puzzle',
                    imageUrl: 'https://x/a.webp',
                }}
                dispatch={vi.fn()}
            />
        );

        expect(container.innerHTML).toBe('');
    });

    it('shows a visible label above every row and titles the motion buttons', () => {
        const { container } = render(
            <SlideLookSection slide={image} dispatch={vi.fn()} />
        );

        const labels = Array.from(
            container.querySelectorAll('p.hud-label')
        ).map((p) => p.textContent);

        expect(labels).toEqual([
            'showEditor.look.fit.label',
            'showEditor.look.kenBurns.label',
            'showEditor.look.captionPos.label',
            'showEditor.look.captionAlign.label',
        ]);

        expect(
            container.querySelector('[title="showEditor.look.kenBurns.in"]')
        ).not.toBeNull();
    });

    it('dispatches fit cover and clears fit and focus on contain', () => {
        const dispatch = vi.fn();

        const { rerender } = render(
            <SlideLookSection slide={image} dispatch={dispatch} />
        );

        fireEvent.click(radio('showEditor.look.fit.cover'));

        expect(dispatch).toHaveBeenCalledWith({
            type: 'update',
            id: 's1',
            patch: { fit: 'cover' },
        });

        rerender(
            <SlideLookSection
                slide={{ ...image, fit: 'cover' }}
                dispatch={dispatch}
            />
        );

        expect(screen.getByLabelText('showEditor.look.focus')).toBeTruthy();

        fireEvent.click(radio('showEditor.look.fit.contain'));

        expect(dispatch).toHaveBeenLastCalledWith({
            type: 'update',
            id: 's1',
            patch: { fit: undefined, focus: undefined },
        });
    });

    it('clears Ken Burns with off', () => {
        const dispatch = vi.fn();

        render(
            <SlideLookSection
                slide={{ ...image, kenBurns: 'in' }}
                dispatch={dispatch}
            />
        );

        fireEvent.click(radio('showEditor.look.kenBurns.off'));

        expect(dispatch).toHaveBeenCalledWith({
            type: 'update',
            id: 's1',
            patch: { kenBurns: undefined },
        });
    });
});
