// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Map as MapIcon, Sparkles } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';

import type { RailViewGroup } from '@/components/hud/shell/rail-types';
import { SideRail } from '@/components/hud/shell/SideRail';

afterEach(cleanup);

const labels = { nav: 'rail', more: 'more', home: 'home' };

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
        render(<SideRail groups={groups} activeKey="world" labels={labels} />);

        expect(screen.getByRole('navigation', { name: 'rail' })).toBeTruthy();
        expect(screen.getByRole('link', { name: 'World' }).getAttribute('aria-current')).toBe('page');
        expect(screen.getByRole('link', { name: 'Overview' }).getAttribute('aria-current')).toBeNull();
        expect(screen.getByRole('link', { name: 'home' }).getAttribute('href')).toBe('/c');
    });

    it('separates groups', () => {
        const { container } = render(<SideRail groups={groups} activeKey={null} labels={labels} />);

        expect(container.querySelectorAll('[data-rail-group]').length).toBe(2);
    });

    it('opens a flyout on click and closes it on Escape', async () => {
        render(<SideRail groups={groups} activeKey={null} labels={labels} />);

        expect(screen.queryByRole('menuitem', { name: 'Spells' })).toBeNull();

        const trigger = screen.getByRole('button', { name: 'Items' });

        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });

        expect(await screen.findByRole('menuitem', { name: 'Spells' })).toBeTruthy();

        fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

        expect(screen.queryByRole('menuitem', { name: 'Spells' })).toBeNull();
    });

    it('highlights the flyout trigger when a nested item is active', () => {
        render(<SideRail groups={groups} activeKey="skills" labels={labels} />);

        const trigger = screen.getByRole('button', { name: 'Items' });

        expect(trigger.className).toContain('border-hud-accent');
        expect(trigger.getAttribute('aria-current')).toBe('true');
    });
});
