// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { RulesSkeleton } from '../RulesSkeleton';

afterEach(cleanup);

it('mirrors the rules book: rail, sections, aside', () => {
    const { container } = render(<RulesSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(
        container.querySelectorAll('[data-slot="skeleton-rules-tab"]')
    ).toHaveLength(8);
    expect(
        container.querySelectorAll('[data-slot="skeleton-rules-section"]')
    ).toHaveLength(2);
    expect(
        container.querySelectorAll('[data-slot="skeleton-rules-aside"]')
    ).toHaveLength(1);
});
