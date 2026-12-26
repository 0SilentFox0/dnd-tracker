// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HudGrid } from '@/components/common/hud-grid/HudGrid';

type Id = 'menu' | 'work';

const box = { x: 0, y: 0, w: 100, h: 100 };

const at = (zone: 'tl' | 'r1') => ({ zone, cells: box, px: box });

function mount(placeWork: boolean, close: () => void) {
    return render(
        <HudGrid<Id>
            ids={['menu', 'work']}
            placed={{
                menu: at('tl'),
                ...(placeWork && { work: at('r1') }),
            }}
            blocks={{ menu: 'menu', work: <span>params</span> }}
            panels={{
                listed: [],
                host: 'menu',
                overlay: box,
                nameOf: (id) => id,
                labels: { button: 'panels', close: 'close' },
                demand: { id: 'work', close },
            }}
        />
    );
}

afterEach(cleanup);

describe('a demanded block', () => {
    it('opens over the screen without a place and closes by button and Esc', () => {
        const close = vi.fn();

        const view = mount(false, close);

        const slot = view.container.querySelector<HTMLElement>(
            '[data-hud-slot="work"]'
        );

        expect(slot?.hidden).toBe(false);

        fireEvent.click(screen.getByRole('button', { name: 'close' }));

        fireEvent.keyDown(document.body, { key: 'Escape' });

        expect(close).toHaveBeenCalledTimes(2);
    });

    it('changes nothing when the block has a place', () => {
        const view = mount(true, vi.fn());

        expect(screen.queryByRole('button', { name: 'close' })).toBeNull();

        expect(
            view.container.querySelector('[data-overlay]')
        ).toBeNull();
    });
});

describe('Esc from a text field', () => {
    it('keeps a demanded panel, with what is typed there', () => {
        const close = vi.fn();

        mount(false, close);

        const input = document.body.appendChild(
            document.createElement('input')
        );

        fireEvent.keyDown(input, { key: 'Escape' });

        expect(close).not.toHaveBeenCalled();

        input.remove();
    });
});
