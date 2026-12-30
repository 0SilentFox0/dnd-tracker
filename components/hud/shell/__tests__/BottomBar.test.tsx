// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Map as MapIcon } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';

import { BottomBar } from '@/components/hud/shell/BottomBar';
import type { RailViewGroup } from '@/components/hud/shell/rail-types';

afterEach(cleanup);

const labels = {
    nav: 'bar',
    more: 'more',
    home: 'home',
    expand: 'expand',
    collapse: 'collapse',
    skip: 'skip',
    settings: 'settings',
    help: 'Knowledge base',
    unread: 'new',
};

const help = {
    href: '/c/help',
    icon: MapIcon,
    label: 'Knowledge base',
    active: false,
};

const leaf = (key: string, label: string) => ({
    key,
    href: `/c/${key}`,
    icon: MapIcon,
    label,
});

const groups: RailViewGroup[] = [
    {
        id: 'game',
        entries: [leaf('overview', 'Overview'), leaf('scenario', 'Scenario'), leaf('music', 'Music')],
    },
    {
        id: 'libraries',
        entries: [
            {
                key: 'character',
                icon: MapIcon,
                label: 'Character',
                items: [leaf('races', 'Races'), leaf('feats', 'Feats')],
            },
        ],
    },
];

describe('BottomBar', () => {
    it('shows the available primary links plus More, skipping missing keys', () => {
        render(<BottomBar groups={groups} activeKey="overview" labels={labels} help={help} />);

        const nav = screen.getByRole('navigation', { name: 'bar' });

        const links = nav.querySelectorAll('a');

        expect([...links].map((a) => a.textContent)).toEqual(['Overview', 'Scenario']);
        expect(screen.getByRole('button', { name: 'more' })).toBeTruthy();
        expect(links[0].getAttribute('aria-current')).toBe('page');
    });

    it('opens the sheet with the remaining links, flyout items expanded', () => {
        render(<BottomBar groups={groups} activeKey={null} labels={labels} help={help} />);

        expect(screen.queryByText('Music')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'more' }));

        expect(screen.getByText('Music')).toBeTruthy();
        expect(screen.getByText('Races')).toBeTruthy();
        expect(screen.getByText('Feats')).toBeTruthy();
    });

    it('keeps the knowledge base in the sheet and marks it on help pages', () => {
        render(
            <BottomBar
                groups={groups}
                activeKey={null}
                labels={labels}
                help={{ ...help, active: true }}
            />
        );

        expect(screen.queryByText('Knowledge base')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'more' }));

        const link = screen.getByRole('link', { name: 'Knowledge base' });

        expect(link.getAttribute('href')).toBe('/c/help');
        expect(link.getAttribute('aria-current')).toBe('page');
    });

    it('shows an extra entry only in the sheet', () => {
        render(
            <BottomBar
                groups={groups}
                activeKey={null}
                labels={labels}
                help={help}
                extra={<button type="button">Abbreviations</button>}
            />
        );

        expect(screen.queryByText('Abbreviations')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'more' }));

        expect(screen.getByRole('button', { name: 'Abbreviations' })).toBeTruthy();
    });

    it('marks an unread leaf with a dot and a spoken suffix', () => {
        const unread: RailViewGroup[] = [
            { id: 'game', entries: [{ ...leaf('overview', 'Overview'), unread: true }] },
        ];

        render(<BottomBar groups={unread} activeKey={null} labels={labels} help={help} />);

        const link = screen.getByRole('link', { name: 'Overview · new' });

        expect(link.querySelector('[data-unread]')).toBeTruthy();
    });
});
