// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HudTabs, type HudTabsStyles } from '@/components/hud/form';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';

const tabs = [
    { id: 'a', label: 'One', content: 'A', badge: 0, group: 'First' },
    {
        id: 'b',
        label: 'Two',
        content: 'B',
        icon: <i data-testid="icon" />,
        invalid: true,
        group: 'Second',
    },
];

const view = (value: string, styles?: HudTabsStyles) => (
    <HudTabs
        tabs={tabs}
        value={value}
        onValueChange={() => undefined}
        header={<b>head</b>}
        styles={{ trigger: 'own-trigger', ...styles }}
    />
);

const size = (el: HTMLElement, sizes: Record<string, number>) => {
    for (const [name, value] of Object.entries(sizes))
        Object.defineProperty(el, name, { configurable: true, value });
};

beforeEach(() => void mockMatchMedia(false));

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('HudTabs lists', () => {
    it.each([
        ['default', {}],
        ['line', { variant: 'line' }],
        ['rail', { variant: 'rail' }],
        ['rail from lg', { variant: 'rail', rail: { from: 'lg' } }],
    ] as [string, HudTabsStyles][])('%s markup', (_, styles) => {
        const { container } = render(view('b', styles));

        expect(
            container.innerHTML.replace(/radix-[^"\s]*?-(trigger|content)/g, '$1')
        ).toMatchSnapshot();
    });

    it.each(['row', 'list'] as const)('narrow rail as a %s', (mobile) => {
        mockMatchMedia(true);
        render(view('a', { variant: 'rail', rail: { mobile } }));

        expect(screen.getByRole('tablist').className).toMatchSnapshot();
        expect(
            screen.getAllByRole('tab').map((tab) => tab.className)
        ).toMatchSnapshot();
        expect(screen.getByText('First').className.includes('hidden')).toBe(
            mobile === 'row'
        );
    });

    it('scrolls an overflowing strip to the active tab, both ways', () => {
        const { rerender } = render(view('a'));

        const list = screen.getByRole('tablist');

        size(list, { scrollWidth: 500, clientWidth: 100 });
        size(screen.getByRole('tab', { name: /One/ }), {
            offsetLeft: 0,
            offsetWidth: 60,
        });
        size(screen.getByRole('tab', { name: /Two/ }), {
            offsetLeft: 200,
            offsetWidth: 80,
        });
        list.scrollLeft = 0;

        rerender(view('b'));
        expect(list.scrollLeft).toBe(204);

        rerender(view('a'));
        expect(list.scrollLeft).toBe(-24);
    });
});
