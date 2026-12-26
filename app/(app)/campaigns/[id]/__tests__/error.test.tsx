// @vitest-environment happy-dom
import { type ComponentProps, useEffect } from 'react';
import { ErrorBoundary } from 'next/dist/client/components/error-boundary';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ callUnmounted: vi.fn(), crash: false }));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('next/headers', () => ({
    cookies: async () => ({ get: () => undefined }),
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: vi.fn() }),
    usePathname: () => '/campaigns/c1/journal',
}));
vi.mock('@/lib/server/demo', () => ({ touchDemoCopy: vi.fn() }));
vi.mock('@/lib/auth', () => ({ getSessionUserId: async () => 'u1' }));
vi.mock('@/lib/server/campaigns/access', () => ({
    getCampaignForLayout: async () => ({
        demoOwnerId: null,
        kind: 'campaign',
        rules: { system: { key: 'd20' } },
        mapLibraryEnabled: false,
        acquaintancesEnabled: false,
        members: [{ role: 'player' }],
    }),
}));
vi.mock('@/lib/server/campaigns/pages/dashboard', () => ({
    readPlayerNavState: async () => ({ hasWorld: false }),
}));
vi.mock('@/lib/server/systems/campaign-system', () => ({
    systemOfCampaign: async () => ({ key: 'homm' }),
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'en',
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: async () => (key: string) => key,
}));
vi.mock('@/lib/providers/prefetched-query', () => ({
    PrefetchedQuery: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/components/layout/CampaignRailFrame', () => ({
    CampaignRailFrame: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="rail">{children}</div>
    ),
}));
vi.mock('@/components/sessions/GameSessionHost', () => ({
    GameSessionHost: () => <div data-testid="session-host" />,
}));
vi.mock('@/components/notifications/NotificationsHost', () => ({
    NotificationsHost: () => <div data-testid="notifications-host" />,
}));
vi.mock('@/components/campaigns/ScaleNamesProvider', () => ({
    ScaleNamesProvider: ({ children }: { children: React.ReactNode }) =>
        children,
}));
vi.mock('@/components/call/CallProvider', () => ({
    CallProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/components/call/CallHost', () => ({
    CallHost: function CallHost() {
        useEffect(() => () => mocks.callUnmounted(), []);

        return <div data-testid="call-host" />;
    },
}));

import CampaignError from '@/app/(app)/campaigns/[id]/error';
import CampaignLayout from '@/app/(app)/campaigns/[id]/layout';

function Page() {
    if (mocks.crash) throw new Error('page broke');

    return <main>page</main>;
}

// Next always passes reset, its type leaves it optional
const errorComponent = CampaignError as ComponentProps<
    typeof ErrorBoundary
>['errorComponent'];

// Next puts error.tsx of a segment between its layout and its page
const tree = () =>
    CampaignLayout({
        children: (
            <ErrorBoundary errorComponent={errorComponent}>
                <Page />
            </ErrorBoundary>
        ),
        params: Promise.resolve({ id: 'c1' }),
    });

const HOSTS = ['rail', 'call-host', 'session-host', 'notifications-host'];

describe('campaign error page', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        cleanup();
        mocks.crash = false;
        vi.clearAllMocks();
    });

    it('keeps the call, the rail and the session hosts mounted when a page throws', async () => {
        const { rerender } = render(await tree());

        const before = HOSTS.map((id) => screen.getByTestId(id));

        expect(screen.getByText('page')).toBeTruthy();

        mocks.crash = true;
        rerender(await tree());

        expect(screen.getByRole('alert').textContent).toContain(
            'common.states.error'
        );
        expect(screen.queryByText('page')).toBeNull();
        expect(HOSTS.map((id) => screen.getByTestId(id))).toEqual(before);
        expect(mocks.callUnmounted).not.toHaveBeenCalled();

        mocks.crash = false;
        fireEvent.click(
            screen.getByRole('button', { name: 'common.states.retry' })
        );

        expect(await screen.findByText('page')).toBeTruthy();
        expect(mocks.callUnmounted).not.toHaveBeenCalled();
    });
});
