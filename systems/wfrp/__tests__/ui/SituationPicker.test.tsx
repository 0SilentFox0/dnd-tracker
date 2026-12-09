// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SituationPicker } from '@/systems/wfrp/ui/sheet-roll/SituationPicker';

const entries = [
    { test: 'charm', when: 'begging', source: 'Alms Charm' },
    { test: 'charm', when: 'attracted', source: 'Striking Looks' },
];

describe('SituationPicker', () => {
    afterEach(cleanup);

    it('renders one checkbox per entry reflecting the picked state', () => {
        render(
            <SituationPicker
                entries={entries}
                isOn={(w) => w === 'begging'}
                toggle={vi.fn()}
            />
        );

        const boxes = screen.getAllByRole('checkbox');

        expect(boxes).toHaveLength(2);
        expect(boxes[0].getAttribute('aria-checked')).toBe('true');
        expect(boxes[1].getAttribute('aria-checked')).toBe('false');
    });

    it('toggles the situation of the clicked row', () => {
        const toggle = vi.fn();

        render(
            <SituationPicker
                entries={entries}
                isOn={() => false}
                toggle={toggle}
            />
        );

        fireEvent.click(screen.getAllByRole('checkbox')[1]);

        expect(toggle).toHaveBeenCalledWith('attracted', true);
    });
});
