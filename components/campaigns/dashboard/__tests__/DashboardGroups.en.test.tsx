// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DashboardGroups } from '@/components/campaigns/dashboard/DashboardGroups';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();
vi.mock('@/lib/hooks/notifications', () => ({
    useNotifications: vi.fn(() => ({ data: undefined })),
}));

afterEach(cleanup);

describe('DashboardGroups en', () => {
    it('renders English groups and tiles without raw keys', async () => {
        await renderWithIntl(
            <DashboardGroups campaignId="c1" isDM pendingDrafts={2} />,
            {
                locale: 'en',
                namespaces: ['common', 'validation', 'dashboard', 'gameTerms'],
            }
        );

        expect(screen.queryByRole('heading', { name: 'Libraries' })).toBeNull();
        expect(screen.getByText(/2 awaiting approval/)).toBeInTheDocument();

        expect(screen.getByText('Scenario')).toBeInTheDocument();
        expect(screen.queryByText('Units')).toBeNull();
        expect(document.body.textContent).not.toMatch(/dashboard\./);
    });
});
