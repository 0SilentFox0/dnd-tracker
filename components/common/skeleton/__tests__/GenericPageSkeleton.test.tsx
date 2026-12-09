// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { GenericPageSkeleton } from '../GenericPageSkeleton';

afterEach(cleanup);

it('renders a header and the requested panels', () => {
    const { container } = render(<GenericPageSkeleton panels={3} />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-generic-panel"]')).toHaveLength(3);
});
