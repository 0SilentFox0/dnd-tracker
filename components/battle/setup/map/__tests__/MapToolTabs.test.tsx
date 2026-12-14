// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Grid2X2, Image as ImageIcon } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapToolTabs, type ToolTabGroup } from '../shared/MapToolTabs';

import { Tabs } from '@/components/ui/tabs';

afterEach(cleanup);

const GROUPS: ToolTabGroup[] = [
    {
        key: 'map',
        label: 'Map',
        items: [
            { id: 'grid', label: 'Grid', icon: Grid2X2 },
            { id: 'bg', label: 'Background', icon: ImageIcon, disabled: true },
        ],
    },
    { key: 'empty', label: 'Empty group', items: [] },
];

function Harness({ root }: { root: { current: HTMLElement | null } }) {
    const [active, setActive] = useState('grid');

    return (
        <Tabs value={active} onValueChange={setActive}>
            <MapToolTabs
                groups={GROUPS}
                active={active}
                ariaLabel="Panels"
                scrollRoot={root}
                toolsLabel="Tools"
            />
        </Tabs>
    );
}

describe('MapToolTabs', () => {
    it('renders labelled groups and skips empty ones', () => {
        render(<Harness root={{ current: null }} />);

        expect(screen.getByText('Map')).toBeTruthy();
        expect(screen.queryByText('Empty group')).toBeNull();
        expect(screen.getByRole('tab', { name: 'Grid' })).toBeTruthy();
    });

    it('marks disabled items as aria-disabled', () => {
        render(<Harness root={{ current: null }} />);

        expect(
            screen
                .getByRole('tab', { name: 'Background' })
                .getAttribute('aria-disabled')
        ).toBe('true');
    });

    it('selects a tab on click and shows its label in the sticky bar', () => {
        render(<Harness root={{ current: null }} />);

        const tab = screen.getByRole('tab', { name: 'Background' });

        fireEvent.mouseDown(tab);
        fireEvent.click(tab);

        expect(tab.getAttribute('data-state')).toBe('active');
        expect(screen.getByTestId('tool-tabs-bar').textContent).toContain(
            'Background'
        );
    });

    it('keeps the sticky bar slim and scrolls the aside to the top', () => {
        const scrollTo = vi.fn();

        render(<Harness root={{ current: { scrollTo } as never }} />);

        const bar = screen.getByTestId('tool-tabs-bar');

        expect(bar.className).toContain('sticky');
        expect(bar.className).toContain('h-10');

        fireEvent.click(screen.getByRole('button', { name: /Tools/ }));

        expect(scrollTo).toHaveBeenCalledWith(
            expect.objectContaining({ top: 0 })
        );
    });
});
