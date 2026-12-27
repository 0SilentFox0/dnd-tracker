// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Map as MapIcon, Sparkles } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RailViewGroup } from '@/components/hud/shell/rail-types';
import { SideRail } from '@/components/hud/shell/SideRail';

afterEach(cleanup);

const labels = {
    nav: 'rail',
    more: 'more',
    home: 'home',
    expand: 'expand',
    collapse: 'collapse',
    skip: 'skip',
    settings: 'settings',
    help: 'Knowledge base',
    unread: 'new',
};

const home = { href: '/campaigns', icon: MapIcon };

const helpItem = (active = false) => ({
    href: '/c/help',
    icon: MapIcon,
    label: 'Knowledge base',
    active,
});

const props = (expanded = false) => ({
    labels,
    help: helpItem(),
    home,
    brand: { href: '/', label: 'Critnest', mark: null },
    settings: { href: '/settings/preferences', icon: MapIcon, label: 'Settings' },
    expansion: { expanded, onToggle: vi.fn() },
});

const groups: RailViewGroup[] = [
    {
        id: 'game',
        entries: [
            { key: 'overview', href: '/c', icon: MapIcon, label: 'Overview' },
            { key: 'world', href: '/c/world', icon: MapIcon, label: 'World' },
        ],
    },
    {
        id: 'libraries',
        entries: [
            {
                key: 'itemsMagic',
                icon: Sparkles,
                label: 'Items',
                items: [
                    { key: 'spells', href: '/c/spells', icon: Sparkles, label: 'Spells' },
                    { key: 'skills', href: '/c/skills', icon: Sparkles, label: 'Skills' },
                ],
            },
        ],
    },
];

describe('SideRail', () => {
    it('renders labelled links and marks only the active one', () => {
        render(<SideRail groups={groups} activeKey="world" {...props()} />);

        expect(screen.getByRole('navigation', { name: 'rail' })).toBeTruthy();
        expect(screen.getByRole('link', { name: 'World' }).getAttribute('aria-current')).toBe('page');
        expect(screen.getByRole('link', { name: 'Overview' }).getAttribute('aria-current')).toBeNull();
        expect(screen.getByRole('link', { name: 'home' }).getAttribute('href')).toBe('/campaigns');
    });

    it('puts the knowledge base above settings and marks it on help pages', () => {
        render(
            <SideRail
                groups={groups}
                activeKey={null}
                {...props()}
                help={helpItem(true)}
            />
        );

        const link = screen.getByRole('link', { name: 'Knowledge base' });

        expect(link.getAttribute('href')).toBe('/c/help');
        expect(link.getAttribute('aria-current')).toBe('page');

        const names = screen
            .getAllByRole('link')
            .map((a) => a.getAttribute('aria-label'));

        expect(names.indexOf('Knowledge base')).toBe(
            names.indexOf('Settings') - 1
        );
    });

    it('separates groups', () => {
        const { container } = render(<SideRail groups={groups} activeKey={null} {...props()} />);

        expect(container.querySelectorAll('[data-rail-group]').length).toBe(2);
    });

    it('opens a flyout on click and closes it on Escape', async () => {
        render(<SideRail groups={groups} activeKey={null} {...props()} />);

        expect(screen.queryByRole('menuitem', { name: 'Spells' })).toBeNull();

        const trigger = screen.getByRole('button', { name: 'Items' });

        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });

        expect(await screen.findByRole('menuitem', { name: 'Spells' })).toBeTruthy();

        fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

        expect(screen.queryByRole('menuitem', { name: 'Spells' })).toBeNull();
    });

    it('highlights the flyout trigger when a nested item is active', () => {
        render(<SideRail groups={groups} activeKey="skills" {...props()} />);

        const trigger = screen.getByRole('button', { name: 'Items' });

        expect(trigger.className).toContain('border-hud-accent');
        expect(trigger.getAttribute('aria-current')).toBe('true');
    });

    it('shows text labels when expanded and calls onToggle', () => {
        const p = props(true);

        render(<SideRail groups={groups} activeKey={null} {...p} />);

        expect(screen.getByText('Overview').className).not.toContain('opacity-0');

        fireEvent.click(screen.getByRole('button', { name: 'collapse' }));

        expect(p.expansion.onToggle).toHaveBeenCalledTimes(1);
    });

    it('hides text labels when collapsed', () => {
        render(<SideRail groups={groups} activeKey={null} {...props()} />);

        expect(screen.getByText('Overview').className).toContain('opacity-0');
        expect(screen.getByRole('button', { name: 'expand' }).getAttribute('aria-expanded')).toBe('false');
    });

    it('marks an unread leaf with a dot and a spoken suffix', () => {
        const unread: RailViewGroup[] = [
            {
                id: 'game',
                entries: [
                    { key: 'overview', href: '/c', icon: MapIcon, label: 'Overview', unread: true },
                    { key: 'world', href: '/c/world', icon: MapIcon, label: 'World' },
                ],
            },
        ];

        render(<SideRail groups={unread} activeKey={null} {...props()} />);

        const link = screen.getByRole('link', { name: 'Overview · new' });

        expect(link.querySelector('[data-unread]')).toBeTruthy();
        expect(
            screen.getByRole('link', { name: 'World' }).querySelector('[data-unread]')
        ).toBeNull();
    });
});
