// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LevelTrack } from '../LevelTrack';

afterEach(cleanup);

describe('LevelTrack', () => {
    it('renders the levels in order with a link between each pair', () => {
        const { container } = render(
            <LevelTrack
                levels={[
                    { key: 'a', label: 'Novice' },
                    { key: 'b', label: 'Adept' },
                    { key: 'c', label: 'Master' },
                ]}
            />
        );

        expect(
            screen.getAllByRole('listitem').map((li) => li.textContent)
        ).toEqual(['Novice', 'Adept', 'Master']);
        expect(
            container.querySelectorAll('[data-slot="level-node"]')
        ).toHaveLength(3);
        expect(
            container.querySelectorAll('[data-slot="level-link"]')
        ).toHaveLength(2);
    });

    it('renders nothing without levels', () => {
        const { container } = render(<LevelTrack levels={[]} />);

        expect(container.firstChild).toBeNull();
    });
});
