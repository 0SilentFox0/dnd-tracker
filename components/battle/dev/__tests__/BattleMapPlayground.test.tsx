// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleMapPlayground } from '../BattleMapPlayground';

import { clickCell } from '@/components/battle/map/__tests__/grid-pointer';

class RO {
    constructor(
        private cb: (
            entries: { contentRect: { width: number; height: number } }[]
        ) => void
    ) {}
    observe() {
        this.cb([{ contentRect: { width: 1000, height: 600 } }]);
    }
    disconnect() {}
    unobserve() {}
}

beforeAll(() => {
    vi.stubGlobal('ResizeObserver', RO);
});

let container: HTMLElement;

beforeEach(() => {
    ({ container } = render(<BattleMapPlayground />));
});

afterEach(cleanup);

const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

const cells = () => container.querySelectorAll('[data-fx-anchor="map"]');

// the narrow header and the side panel both carry the mode tabs and the turn buttons
const both = (name: string) => screen.getAllByRole('button', { name });

const panels = () => {
    const [bar, side] = screen
        .getAllByRole('navigation', { name: 'Mode' })
        .map((nav) => nav.parentElement as HTMLElement);

    return { bar, side: side.parentElement as HTMLElement };
};

describe('BattleMapPlayground', () => {
    it('shows the map settings, the active participant and an empty log', () => {
        const { bar, side } = panels();

        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
            'Battle map playground'
        );
        expect(within(side).getByText('Grid opacity: 0.35')).toBeTruthy();
        expect(field('Columns').value).toBe('20');
        expect(field('Rows').value).toBe('12');
        expect(field('Margins (cells)').value).toBe('0');
        expect(within(side).getByText('Knight')).toBeTruthy();
        expect(side.textContent).toContain('HP 44/52 · Movement left: 6 cells');
        expect(side.textContent).toContain('Sword · melee');
        expect(side.textContent).toContain('LogEmpty');
        expect(
            within(bar)
                .getAllByRole('button')
                .map((b) => b.textContent)
        ).toEqual(['Move', 'Attack', 'Template', 'Next turn', 'Reset']);
        expect(cells()).toHaveLength(8);
    });

    it('clamps the grid size and the margins', () => {
        fireEvent.change(field('Columns'), { target: { value: '99' } });
        expect(field('Columns').value).toBe('40');
        fireEvent.change(field('Rows'), { target: { value: '2' } });
        expect(field('Rows').value).toBe('4');
        fireEvent.change(field('Rows'), { target: { value: '14' } });
        fireEvent.change(field('Margins (cells)'), { target: { value: '9' } });
        expect(field('Margins (cells)').value).toBe('5');
    });

    it('the opacity slider writes the map', () => {
        fireEvent.change(screen.getByRole('slider'), {
            target: { value: '0.6' },
        });
        expect(screen.getByText('Grid opacity: 0.60')).toBeTruthy();
    });

    it('both mode tabs switch together, both buttons end the turn, reset starts over', () => {
        const pressed = (name: string) =>
            both(name).map((b) => b.getAttribute('aria-pressed'));

        expect(pressed('Move')).toEqual(['true', 'true']);
        fireEvent.click(both('Attack')[0]);
        expect(pressed('Attack')).toEqual(['true', 'true']);
        expect(pressed('Move')).toEqual(['false', 'false']);
        fireEvent.click(both('Template')[1]);
        expect(pressed('Template')).toEqual(['true', 'true']);

        fireEvent.click(both('Next turn')[0]);
        fireEvent.click(both('Next turn')[1]);

        const { side } = panels();

        expect(side.textContent).toContain('Magic missile · ranged · 60 ft');
        expect(side.textContent).toContain('turn Mageturn Archer');

        fireEvent.click(both('Reset')[1]);
        expect(pressed('Move')).toEqual(['true', 'true']);
        expect(side.textContent).toContain('LogEmpty');
        expect(within(side).getByText('Knight')).toBeTruthy();
    });

    it('a click on the map reaches the playground: a template blast is logged', () => {
        fireEvent.click(both('Template')[0]);

        const knight = container.querySelector(
            '[data-fx-participant="knight"][data-fx-anchor="map"]'
        );

        expect(knight).not.toBeNull();
        clickCell(container, { x: 3, y: 6 });
        expect(panels().side.textContent).toMatch(
            /Log(?:template 3:6|outOfRange)/
        );
    });
});
