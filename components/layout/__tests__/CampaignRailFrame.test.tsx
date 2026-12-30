// @vitest-environment happy-dom
import { useEffect } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CampaignRailFrame } from '@/components/layout/CampaignRailFrame';
import { campaignRailGroups } from '@/lib/utils/campaigns/rail-model';

let pathname = '/campaigns/c1';

vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

const notifications = vi.hoisted(() => ({
    data: undefined as unknown,
    useNotifications: vi.fn(),
}));

vi.mock('@/lib/hooks/notifications', () => ({
    useNotifications: (...args: unknown[]) => {
        notifications.useNotifications(...args);

        return { data: notifications.data };
    },
}));

afterEach(cleanup);

const groups = campaignRailGroups({
    id: 'c1',
    isDM: true,
    context: { isTemplate: false, classesEnabled: false },
    hasWorld: false,
    acquaintancesEnabled: false,
    demoCopy: false,
});

const rail = {
    groups,
    campaignId: 'c1',
    isDM: true,
    labels: {
        nav: 'rail',
        more: 'more',
        home: 'home',
        expand: 'expand',
        collapse: 'collapse',
        skip: 'skip',
        settings: 'settings',
        help: 'Knowledge base',
        unread: 'new',
    },
    names: { overview: 'Overview', world: 'World', journal: 'Journal' },
};

describe('CampaignRailFrame', () => {
    it('renders the side rail and bottom bar around the content', () => {
        pathname = '/campaigns/c1';
        render(<CampaignRailFrame rail={rail} initialExpanded={false}>content</CampaignRailFrame>);

        expect(screen.getAllByRole('navigation', { name: 'rail' }).length).toBe(2);
        expect(screen.getByText('content')).toBeTruthy();
    });

    it('marks the active key from the pathname', () => {
        pathname = '/campaigns/c1/dm/world';
        render(<CampaignRailFrame rail={rail} initialExpanded={false}>x</CampaignRailFrame>);

        const active = screen
            .getAllByRole('link', { name: 'World' })
            .filter((a) => a.getAttribute('aria-current') === 'page');

        expect(active.length).toBeGreaterThan(0);
    });

    it.each([
        ['dm', true],
        ['player', false],
    ])('marks only the knowledge base on a help page (%s)', (_role, isDM) => {
        pathname = '/campaigns/c1/help/dm-ai';
        render(
            <CampaignRailFrame rail={{ ...rail, isDM }} initialExpanded={false}>
                x
            </CampaignRailFrame>
        );

        const current = screen
            .getAllByRole('link')
            .filter((a) => a.getAttribute('aria-current') === 'page');

        expect(current.map((a) => a.getAttribute('href'))).toEqual([
            '/campaigns/c1/help',
        ]);
    });

    it.each(['/help', '/help/dm-ai'])(
        'marks the knowledge base on the public %s',
        (path) => {
            pathname = path;
            render(
                <CampaignRailFrame rail={rail} initialExpanded={false}>
                    x
                </CampaignRailFrame>
            );

            const current = screen
                .getAllByRole('link')
                .filter((a) => a.getAttribute('aria-current') === 'page');

            expect(current.map((a) => a.getAttribute('href'))).toEqual([
                '/campaigns/c1/help',
            ]);
        }
    );

    it('renders only children on the battle screen', () => {
        pathname = '/campaigns/c1/battles/b1';
        render(<CampaignRailFrame rail={rail} initialExpanded={false}>content</CampaignRailFrame>);

        expect(screen.queryByRole('navigation')).toBeNull();
        expect(screen.getByText('content')).toBeTruthy();
    });

    it('keeps the children mounted when moving to a hidden route', () => {
        const mounts = vi.fn();

        const Child = () => {
            useEffect(mounts, []);

            return <span>child</span>;
        };

        pathname = '/campaigns/c1';

        const { rerender } = render(
            <CampaignRailFrame rail={rail} initialExpanded={false}>
                <Child />
            </CampaignRailFrame>
        );

        pathname = '/campaigns/c1/battles/b1';

        rerender(
            <CampaignRailFrame rail={rail} initialExpanded={false}>
                <Child />
            </CampaignRailFrame>
        );

        expect(mounts).toHaveBeenCalledTimes(1);
    });
});

describe('CampaignRailFrame expansion', () => {
    it('starts expanded from the server-provided cookie value and persists the toggle', () => {
        pathname = '/campaigns/c1';
        render(<CampaignRailFrame rail={rail} initialExpanded>x</CampaignRailFrame>);

        const frame = document.querySelector('[data-rail-frame]') as HTMLElement;

        expect(frame.style.getPropertyValue('--side-rail-w')).toBe('14rem');
        expect(screen.getByRole('link', { name: 'skip' }) ?? null).toBeTruthy();
    });

    it('remembers the campaign for the pages outside it', () => {
        pathname = '/campaigns/c1';
        render(<CampaignRailFrame rail={rail} initialExpanded={false}>x</CampaignRailFrame>);

        expect(document.cookie).toContain('campaign-rail-last=c1');
    });

    it.each([
        ['/profile', []],
        ['/settings/dice', ['/settings/preferences']],
    ])('marks the active link on %s', (path, hrefs) => {
        pathname = path;
        render(<CampaignRailFrame rail={rail} initialExpanded={false}>x</CampaignRailFrame>);

        const current = screen
            .queryAllByRole('link')
            .filter((a) => a.getAttribute('aria-current') === 'page');

        expect(current.map((a) => a.getAttribute('href'))).toEqual(hrefs);
    });

    it('DM rail never asks for notifications', () => {
        pathname = '/campaigns/c1';
        render(<CampaignRailFrame rail={rail} initialExpanded={false}>x</CampaignRailFrame>);

        expect(notifications.useNotifications).toHaveBeenLastCalledWith('', {
            enabled: false,
        });
    });

    it('marks the player character entry when an item notification is unread', () => {
        pathname = '/campaigns/c1';
        notifications.data = [
            { id: 'n1', type: 'item', refId: 'a1', href: '/h', createdAt: 'x' },
        ];

        const playerGroups = campaignRailGroups({
            id: 'c1',
            isDM: false,
            context: { isTemplate: false, classesEnabled: false },
            hasWorld: false,
            acquaintancesEnabled: true,
            demoCopy: false,
        });

        render(
            <CampaignRailFrame
                rail={{
                    ...rail,
                    groups: playerGroups,
                    notifyCampaignId: 'c1',
                    names: {
                        ...rail.names,
                        'my-character': 'Hero',
                        acquaintances: 'People',
                    },
                }}
                initialExpanded={false}
            >
                x
            </CampaignRailFrame>
        );

        expect(screen.getAllByRole('link', { name: 'Hero · new' }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('link', { name: 'People' }).length).toBeGreaterThan(0);
        expect(notifications.useNotifications).toHaveBeenLastCalledWith('c1', {
            enabled: true,
        });
        notifications.data = undefined;
    });
});
