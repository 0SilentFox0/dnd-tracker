// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { GraphPageSkeleton } from '../GraphPageSkeleton';

afterEach(cleanup);

it('mirrors the graph page: header and canvas', () => {
    const { container } = render(<GraphPageSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-graph-canvas"]')).toHaveLength(1);
});
