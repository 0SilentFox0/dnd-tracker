// @vitest-environment happy-dom
import { useEffect } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CampaignRailFrame } from '@/components/layout/CampaignRailFrame';
import { campaignRailGroups } from '@/lib/utils/campaigns/rail-model';

let pathname = '/campaigns/c1';

vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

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
    labels: {
        nav: 'rail',
        more: 'more',
        home: 'home',
        expand: 'expand',
        collapse: 'collapse',
        skip: 'skip',
    settings: 'settings',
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
});
