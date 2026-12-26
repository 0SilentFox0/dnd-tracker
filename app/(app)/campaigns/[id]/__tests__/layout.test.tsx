import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    userId: 'u1',
    demoOwnerId: 'u1' as string | null,
    wfrp: false,
    role: 'player',
    key: undefined as string | null | undefined,
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/headers', () => ({
    cookies: async () => ({ get: () => undefined }),
}));
vi.mock('@/lib/server/demo', () => ({ touchDemoCopy: vi.fn() }));
vi.mock('@/lib/auth', () => ({
    getSessionUserId: () => Promise.resolve(mocks.userId),
}));
vi.mock('@/lib/server/campaigns/access', () => ({
    getCampaignForLayout: () =>
        Promise.resolve({
            demoOwnerId: mocks.demoOwnerId,
            kind: 'campaign',
            rules: { system: { key: 'd20' } },
            mapLibraryEnabled: false,
            acquaintancesEnabled: false,
            members: [{ role: mocks.role }],
        }),
}));
vi.mock('@/lib/server/campaigns/pages/dashboard', () => ({
    readPlayerNavState: () => Promise.resolve({ hasWorld: false }),
}));
vi.mock('@/components/layout/CampaignRailFrame', () => ({
    CampaignRailFrame: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="rail-frame">{children}</div>
    ),
}));
vi.mock('@/components/onboarding/DemoTourCoordinator', () => ({
    DemoTourCoordinator: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="tour-coordinator">{children}</div>
    ),
}));
vi.mock('@/components/campaigns/demo', () => ({
    DemoBanner: () => <div data-testid="demo-banner" />,
}));
vi.mock('@/lib/server/systems/campaign-system', () => ({
    systemOfCampaign: () => {
        const key =
            mocks.key !== undefined ? mocks.key : mocks.wfrp ? 'wfrp' : 'homm';

        return Promise.resolve(key === null ? null : { key });
    },
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: () => Promise.resolve('en'),
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/components/common/states', () => ({
    ErrorState: ({ error }: { error: Error }) => (
        <div data-testid="error-state">{error.message}</div>
    ),
}));
vi.mock('@/lib/i18n/scopes/extend-locale-scope', () => ({
    ExtendLocaleScope: ({
        children,
        namespaces,
    }: {
        children: React.ReactNode;
        namespaces: string[];
    }) => <div data-scope={namespaces.join(',')}>{children}</div>,
}));
vi.mock('@/lib/providers/prefetched-query', () => ({
    PrefetchedQuery: ({
        queryKey,
        data,
        children,
    }: {
        queryKey: unknown[];
        data: unknown;
        children: React.ReactNode;
    }) => (
        <div
            data-seed-key={queryKey.join(':')}
            data-seed={JSON.stringify(data)}
        >
            {children}
        </div>
    ),
}));
vi.mock('@/components/sessions/GameSessionHost', () => ({
    GameSessionHost: () => <div data-testid="session-host" />,
}));
vi.mock('@/components/campaigns/ScaleNamesProvider', () => ({
    ScaleNamesProvider: ({ children }: { children: React.ReactNode }) =>
        children,
}));
vi.mock('@/components/call/CallProvider', () => ({
    CallProvider: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="call-provider">{children}</div>
    ),
}));
vi.mock('@/components/call/CallHost', () => ({
    CallHost: () => <div data-testid="call-host" />,
}));
vi.mock('@/components/notifications/NotificationsHost', () => ({
    NotificationsHost: () => <div data-testid="notifications-host" />,
}));

import CampaignLayout from '@/app/(app)/campaigns/[id]/layout';

afterEach(() => {
    mocks.demoOwnerId = 'u1';
    mocks.wfrp = false;
    mocks.role = 'player';
    mocks.key = undefined;
});

describe('CampaignLayout', () => {
    async function html() {
        return renderToStaticMarkup(
            await CampaignLayout({
                children: <main>campaign</main>,
                params: Promise.resolve({ id: 'c1' }),
            })
        );
    }

    it('wraps the campaign content in the rail frame for members', async () => {
        expect(await html()).toContain('rail-frame');
    });

    it('mounts tours but skips the member-only notifications host for demos', async () => {
        const markup = await html();

        expect(markup).toContain('tour-coordinator');
        expect(markup).not.toContain('notifications-host');
        expect(markup).not.toContain('call-provider');
    });

    it('keeps the notifications host on regular campaigns and does not mount tours', async () => {
        mocks.demoOwnerId = null;

        const markup = await html();

        expect(markup).not.toContain('tour-coordinator');
        expect(markup).toContain('notifications-host');
        expect(markup).toContain('call-provider');
        expect(markup).toContain('call-host');
    });

    it('seeds the campaign system for the header from the layout read', async () => {
        mocks.demoOwnerId = null;

        const markup = await html();

        expect(markup).toContain('data-seed-key="campaign-system:c1"');
        expect(markup).toContain(
            'data-seed="{&quot;key&quot;:&quot;homm&quot;}"'
        );
    });

    it('shows the unknown-system message instead of the page when rules carry no valid system', async () => {
        mocks.demoOwnerId = null;

        for (const key of [null, 'nope']) {
            mocks.key = key;

            const markup = await html();

            expect(markup).toContain('validation.unknownSystem');
            expect(markup).not.toContain('campaign</main>');
        }
    });
});
