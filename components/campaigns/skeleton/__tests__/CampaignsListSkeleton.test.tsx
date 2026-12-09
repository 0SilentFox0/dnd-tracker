// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { CampaignsListSkeleton } from '../CampaignsListSkeleton';

afterEach(cleanup);

it('mirrors the campaigns list: header, cards, new tile', () => {
    const { container } = render(<CampaignsListSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-campaigns-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-campaign-card"]')).toHaveLength(5);
    expect(container.querySelectorAll('[data-slot="skeleton-campaign-new"]')).toHaveLength(1);
});
