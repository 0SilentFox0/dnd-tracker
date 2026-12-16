// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DashboardGroups } from '@/components/campaigns/dashboard/DashboardGroups';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { parseRules } from '@/lib/utils/rules/schema';

// real uk messages
enableRealIntl();

afterEach(cleanup);

const NAMESPACES = ['common', 'validation', 'dashboard', 'gameTerms'] as const;

const render = (ui: React.ReactElement) =>
    renderWithIntl(ui, { namespaces: NAMESPACES });

const FULL_CONTEXT = {
    isTemplate: false,
    classesEnabled: false,
    system: parseRules({ system: { key: 'homm' } }).system,
};

describe('DashboardGroups', () => {
    it('DM page hosting its blocks renders no group tiles', async () => {
        const { container } = await render(
            <DashboardGroups
                campaignId="c1"
                pendingDrafts={0}
                context={FULL_CONTEXT}
                layout={{ hostsDmBlocks: true }}
            />
        );

        expect(screen.queryByRole('heading', { name: 'Бібліотеки' })).toBeNull();
        expect(screen.queryByText('Юніти')).toBeNull();
        expect(screen.queryByText('Сценарій')).toBeNull();
        expect(screen.queryByText('Персонажі')).toBeNull();
        expect(
            container.querySelector('[data-tour="dashboard.search"]')
        ).toBeNull();
        expect(
            container.querySelector('[data-tour="dashboard.sections"]')
        ).toBeNull();
    });

    it('without hosted blocks the DM still reaches every section', async () => {
        await render(
            <DashboardGroups
                campaignId="c1"
                pendingDrafts={0}
                context={FULL_CONTEXT}
            />
        );

        for (const t of ['Сценарій', 'Персонажі'])
            expect(screen.getByText(t)).toBeTruthy();

        expect(screen.queryByText('Юніти')).toBeNull();
    });

    it('shows pending drafts in the characters subtitle', async () => {
        await render(
            <DashboardGroups campaignId="c1" pendingDrafts={2} />
        );

        expect(screen.getByText(/2 на схваленні/)).toBeTruthy();
    });

    it('DM in a campaign sees the acquaintances tile in the game group, a template does not', async () => {
        const { unmount } = await render(
            <DashboardGroups campaignId="c1" pendingDrafts={0} />
        );

        expect(
            screen.getByText('Знайомства').closest('a')?.getAttribute('href')
        ).toBe('/campaigns/c1/acquaintances');

        unmount();
        await render(
            <DashboardGroups
                campaignId="c1"
                pendingDrafts={0}
                context={{ isTemplate: true, classesEnabled: false }}
            />
        );

        expect(screen.queryByText('Знайомства')).toBeNull();
    });
});
