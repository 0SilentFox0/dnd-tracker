// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { ContentListSkeleton } from '../ContentListSkeleton';

afterEach(cleanup);

it('mirrors a content list: header, chips, search, card grid', () => {
    const { container } = render(<ContentListSkeleton chips={5} search cards={6} />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-page-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-list-card"]')).toHaveLength(6);
    expect(container.querySelectorAll('[data-slot="skeleton-entity-card"]')).toHaveLength(6);
});
