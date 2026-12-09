// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { CampaignDashboardSkeleton } from '../CampaignDashboardSkeleton';

afterEach(cleanup);

it('mirrors the overview: hero and dashboard panels', () => {
    const { container } = render(<CampaignDashboardSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-dashboard-hero"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-dashboard-panel"]')).toHaveLength(6);
});
