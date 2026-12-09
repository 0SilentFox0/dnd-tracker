// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { AccordionListSkeleton } from '../AccordionListSkeleton';

afterEach(cleanup);

it('mirrors an accordion list: header and collapsed group rows', () => {
    const { container } = render(<AccordionListSkeleton rows={6} panel />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-page-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-accordion-row"]')).toHaveLength(6);
});
