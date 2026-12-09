// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { CompendiumSkeleton } from '../CompendiumSkeleton';

afterEach(cleanup);

it('mirrors the compendium wizard: rail, step, summary', () => {
    const { container } = render(<CompendiumSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-compendium-rail"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-compendium-step"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-compendium-summary"]')).toHaveLength(1);
});
