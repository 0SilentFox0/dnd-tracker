import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ProfileLayout from '@/app/(app)/profile/layout';
import SettingsLayout from '@/app/(app)/settings/layout';

const mocks = vi.hoisted(() => ({
    seed: { user: { id: 'u1' } } as { user: { id: string } } | null,
    lastRail: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
    getAccountSeed: () => Promise.resolve(mocks.seed),
}));
vi.mock('@/lib/server/campaigns/pages/has-dm-role', () => ({
    hasDmRole: () => Promise.resolve(false),
}));
vi.mock('@/lib/server/campaigns/rail', () => ({
    readLastCampaignRail: mocks.lastRail,
}));
vi.mock('@/components/layout/CampaignRailFrame', () => ({
    CampaignRailFrame: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="rail-frame">{children}</div>
    ),
}));
vi.mock('@/components/layout/account/AccountShell', () => ({
    AccountShell: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="account-shell">{children}</div>
    ),
}));
vi.mock('@/lib/hooks/auth', () => ({
    AccountSeedProvider: ({ children }: { children: React.ReactNode }) =>
        children,
}));
vi.mock('@/lib/i18n/scopes/locale-scope', () => ({
    LocaleScope: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(() => {
    mocks.seed = { user: { id: 'u1' } };
    mocks.lastRail.mockReset();
});

describe.each([
    ['profile', ProfileLayout],
    ['settings', SettingsLayout],
])('%s layout', (_name, Layout) => {
    const html = async () =>
        renderToStaticMarkup(await Layout({ children: <main>page</main> }));

    it('wraps the account shell in the rail of the last campaign', async () => {
        mocks.lastRail.mockResolvedValue({ rail: {}, initialExpanded: false });

        const markup = await html();

        expect(mocks.lastRail).toHaveBeenCalledWith('u1');
        expect(markup.indexOf('rail-frame')).toBeGreaterThan(-1);
        expect(markup.indexOf('rail-frame')).toBeLessThan(
            markup.indexOf('account-shell')
        );
    });

    it('renders the shell alone without a rail', async () => {
        mocks.lastRail.mockResolvedValue(null);

        const markup = await html();

        expect(markup).not.toContain('rail-frame');
        expect(markup).toContain('page</main>');
    });

    it('reads nothing for a visitor without a session', async () => {
        mocks.seed = null;

        expect(await html()).not.toContain('rail-frame');
        expect(mocks.lastRail).not.toHaveBeenCalled();
    });
});
