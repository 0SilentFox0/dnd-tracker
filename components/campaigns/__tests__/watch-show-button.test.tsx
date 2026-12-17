// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WatchShowButton } from '@/components/campaigns/WatchShowButton';

const nav = vi.hoisted(() => ({ path: '/campaigns/c1' }));

const tour = vi.hoisted(() => ({ id: null as string | null }));

vi.mock('next/navigation', () => ({ usePathname: () => nav.path }));
vi.mock('@/lib/hooks/campaigns', () => ({
    useWatchShow: () => ({ href: '/campaigns/c1/show' }),
}));
vi.mock('@/lib/onboarding/active-demo-tour', () => ({
    useActiveDemoTour: () => tour.id,
}));

afterEach(() => {
    cleanup();
    tour.id = null;
});

const pill = () => document.querySelector('[data-tour="show.header"]');

describe('WatchShowButton', () => {
    it('renders on other campaign routes', () => {
        nav.path = '/campaigns/c1';
        render(<WatchShowButton />);

        expect(pill()).not.toBeNull();
    });

    it.each([
        '/campaigns/c1/show',
        '/campaigns/c1/dm/show/d1',
        '/campaigns/c1/dm/show',
    ])('hides on the show route %s', (path) => {
        nav.path = path;
        render(<WatchShowButton />);

        expect(pill()).toBeNull();
    });

    it('stays for the show demo tour, whose last step points at it', () => {
        nav.path = '/campaigns/c1/dm/show/d1';
        tour.id = 'show';
        render(<WatchShowButton />);

        expect(pill()).not.toBeNull();
    });

    it('does not hide on a look-alike route', () => {
        nav.path = '/campaigns/c1/showcase';
        render(<WatchShowButton />);

        expect(pill()).not.toBeNull();
    });
});
