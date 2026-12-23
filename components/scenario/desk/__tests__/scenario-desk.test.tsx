// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioDesk } from '../ScenarioDesk';

const layout = {
    ref: () => {},
    measured: true,
    scenesInDrawer: false,
    contextInDrawer: false,
};

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

vi.mock('@/components/ui/side-sheet', () => ({
    SideSheet: ({ open, side, children }: { open: boolean; side?: string; children: React.ReactNode }) =>
        open ? <div data-testid={`sheet-${side ?? 'right'}`}>{children}</div> : null,
}));

afterEach(() => {
    cleanup();
    layout.scenesInDrawer = false;
    layout.contextInDrawer = false;
});

const zones = { scenes: <p>SCENES</p>, context: <p>CONTEXT</p> };

describe('ScenarioDesk', () => {
    it('renders scenes, centre and context zones', () => {
        render(<ScenarioDesk layout={layout} zones={zones} focus={false}><p>BODY</p></ScenarioDesk>);

        expect(screen.getByText('SCENES')).toBeTruthy();
        expect(screen.getByText('BODY')).toBeTruthy();
        expect(screen.getByText('CONTEXT')).toBeTruthy();
    });

    it('focus hides both zones, keeps the centre', () => {
        const { container } = render(
            <ScenarioDesk layout={layout} zones={zones} focus><p>BODY</p></ScenarioDesk>
        );

        expect(screen.queryByText('SCENES')).toBeNull();
        expect(screen.queryByText('CONTEXT')).toBeNull();
        expect(screen.getByText('BODY')).toBeTruthy();
        expect(container.querySelector('.sd-desk')?.hasAttribute('data-focus')).toBe(true);
    });

    it('without context the grid has two columns', () => {
        const { container } = render(
            <ScenarioDesk layout={layout} zones={{ scenes: <p>SCENES</p> }} focus={false}><p>BODY</p></ScenarioDesk>
        );

        expect(container.querySelector('.sd-grid')?.getAttribute('data-ctx')).toBe('none');
        expect(container.querySelector('.sd-zone-context')).toBeNull();
    });

    it('mounts the context content only once the width is known', () => {
        layout.measured = false;

        const { container } = render(
            <ScenarioDesk layout={layout} zones={zones} focus={false}><p>BODY</p></ScenarioDesk>
        );

        expect(container.querySelector('.sd-zone-context')).toBeTruthy();
        expect(screen.queryByText('CONTEXT')).toBeNull();

        layout.measured = true;
    });

    it('drawer mode moves zones into side sheets, only when open', () => {
        layout.scenesInDrawer = true;
        layout.contextInDrawer = true;

        const { container, rerender } = render(
            <ScenarioDesk layout={layout} zones={zones} focus={false}><p>BODY</p></ScenarioDesk>
        );

        expect(container.querySelector('.sd-zone')).toBeNull();
        expect(screen.queryByText('SCENES')).toBeNull();

        rerender(
            <ScenarioDesk layout={layout} zones={zones} focus={false} sheets={{ scenes: { open: true, onOpenChange: () => {} }, context: { open: true, onOpenChange: () => {} } }}><p>BODY</p></ScenarioDesk>
        );

        expect(screen.getByTestId('sheet-left').textContent).toBe('SCENES');
        expect(screen.getByTestId('sheet-right').textContent).toBe('CONTEXT');
    });
});
