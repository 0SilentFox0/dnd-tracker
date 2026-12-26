// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
    query: {} as { isPending?: boolean; isError?: boolean },
    events: [] as unknown[],
    unseen: [] as unknown[],
    battle: null as string | null,
    show: null as string | null,
}));

const markRead = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/notifications', () => ({
    useMyNotifications: () => ({
        data: state.query.isPending ? undefined : state.events,
        refetch: vi.fn(),
        ...state.query,
    }),
    useMarkMyRead: () => ({ markRead }),
}));
vi.mock('@/lib/hooks/onboarding', () => ({
    useWhatsNew: () => ({
        entries: [],
        unseen: state.unseen,
        markSeen: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useJoinBattle: () => ({ href: state.battle }),
    useWatchShow: () => ({ href: state.show }),
}));
vi.mock('@/components/onboarding/WhatsNewDialog', () => ({
    WhatsNewDialog: ({ open }: { open: boolean }) =>
        open ? <div>whats-new-open</div> : null,
}));

import { NotificationBell } from '@/components/notifications/NotificationBell';
import { WhatsNewButton } from '@/components/notifications/WhatsNewButton';

const event = (id: string) => ({
    id,
    type: 'item',
    refId: `r-${id}`,
    href: `/campaigns/c1/character?tab=${id}`,
    createdAt: new Date().toISOString(),
    campaignId: 'c1',
    campaignName: 'Alpha',
});

const open = () =>
    fireEvent.click(
        screen.getByRole('button', { name: 'common.notificationCenter.bell' })
    );

beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(state, {
        query: {},
        events: [],
        unseen: [],
        battle: null,
        show: null,
    });
});

afterEach(cleanup);

describe('NotificationBell', () => {
    it.each([{ isPending: true }, { isError: true }])(
        'does not say there are no events while the list is %o',
        (query) => {
            state.query = query;
            render(<NotificationBell />);
            open();

            expect(
                screen.queryByText('common.notificationCenter.empty')
            ).toBeNull();
        }
    );

    it('counts unread events only, not unseen whats-new entries', () => {
        state.events = [event('a'), event('b')];
        state.unseen = [{ id: 'w1' }];

        render(<NotificationBell />);

        expect(screen.getByTestId('bell-count').textContent).toBe('2');
    });

    it('live sessions add only a dot, not a count', () => {
        state.battle = '/campaigns/c1/battles/b1';

        render(<NotificationBell />);

        expect(screen.queryByTestId('bell-count')).toBeNull();
        expect(screen.getByTestId('bell-live')).toBeTruthy();

        open();

        expect(
            screen
                .getByText('common.notificationCenter.joinBattle')
                .closest('a')
                ?.getAttribute('href')
        ).toBe('/campaigns/c1/battles/b1');
    });

    it('shows the empty state without events', () => {
        render(<NotificationBell />);
        open();

        expect(
            screen.getByText('common.notificationCenter.empty')
        ).toBeTruthy();
        expect(
            screen.queryByText('common.notificationCenter.markAll')
        ).toBeNull();
    });

    it('clicking an event marks it read and links to its href', () => {
        state.events = [event('a')];

        render(<NotificationBell />);
        open();

        const link = screen.getByText('common.notifications.item').closest('a');

        expect(link?.getAttribute('href')).toBe(
            '/campaigns/c1/character?tab=a'
        );
        expect(screen.getByText(/Alpha/)).toBeTruthy();

        fireEvent.click(link as HTMLElement);

        expect(markRead).toHaveBeenCalledWith({ ids: ['a'] });
    });

    it('mark all read sends all', () => {
        state.events = [event('a'), event('b')];

        render(<NotificationBell />);
        open();
        fireEvent.click(screen.getByText('common.notificationCenter.markAll'));

        expect(markRead).toHaveBeenCalledWith({ all: true });
    });

    it.each(['dmRequest', 'dmAnswer'])(
        'renders text and icon for %s',
        (type) => {
            state.events = [{ ...event('a'), type }];

            render(<NotificationBell />);
            open();

            const link = screen
                .getByText(`common.notifications.${type}`)
                .closest('a');

            expect(link?.querySelector('svg')).toBeTruthy();
        }
    );
});

describe('WhatsNewButton', () => {
    it('opens the whats-new dialog and shows the unseen count', () => {
        state.unseen = [{ id: 'w1' }];

        render(<WhatsNewButton />);

        expect(screen.getByTestId('whats-new-count').textContent).toBe('1');

        fireEvent.click(
            screen.getByRole('button', {
                name: /common\.notificationCenter\.whatsNewCount/,
            })
        );

        expect(screen.getByText('whats-new-open')).toBeTruthy();
    });
});
