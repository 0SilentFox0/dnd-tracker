// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MapEditorShell } from '../MapEditorShell';

import { useMapEditorUi } from '@/lib/hooks/terrain';

const listeners = new Set<() => void>();

function setWidth(width: number) {
    window.matchMedia = ((query: string) => {
        const min = Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);

        return {
            matches: width >= min,
            media: query,
            addEventListener: (_: string, fn: () => void) => listeners.add(fn),
            removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
        } as unknown as MediaQueryList;
    }) as typeof window.matchMedia;
}

function Harness() {
    const ui = useMapEditorUi();

    return (
        <MapEditorShell
            layout={ui.layout}
            tools={{
                open: ui.toolsOpen,
                onOpenChange: ui.setToolsOpen,
                labels: { open: 'Tools', close: 'Close', expand: 'Expand', collapse: 'Collapse' },
            }}
            header={{
                title: 'Map',
                modeLabel: 'World',
                closeLabel: 'Close editor',
                onClose: () => undefined,
                ribbon: <div>ribbon</div>,
                actions: <button type="button">save</button>,
            }}
            toolPanel={{ header: null, body: <p>panel body</p> }}
            style={{
                title: 'Map style',
                subtitle: 'sub',
                closeLabel: 'Close',
                open: true,
                inFlow: ui.wide,
                onOpenChange: ui.setStyleOpen,
                body: <p>style body</p>,
            }}
        >
            <main>canvas</main>
        </MapEditorShell>
    );
}

afterEach(() => {
    cleanup();
    listeners.clear();
});

describe('MapEditorShell layouts', () => {
    it('desktop keeps the tool panel inline', () => {
        setWidth(1100);

        const { container } = render(<Harness />);

        expect(container.querySelector('aside')).not.toBeNull();
        expect(screen.getByText('style body')).toBeTruthy();
    });

    it('tablet moves the tool panel into a left sheet', () => {
        setWidth(800);

        const { container } = render(<Harness />);

        expect(container.querySelector('aside')).toBeNull();
        expect(screen.queryByText('panel body')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Tools' }));

        expect(screen.getByText('panel body')).toBeTruthy();
    });

    it('phone puts options in a bottom sheet and the ribbon in a dock', () => {
        setWidth(400);

        const { container } = render(<Harness />);

        expect(container.querySelector('aside')).toBeNull();
        expect(screen.getByText('panel body')).toBeTruthy();
        expect(container.querySelector('nav')?.textContent).toBe('ribbon');
        expect(screen.getByTestId('tool-sheet-body').className).toContain('max-h-24');

        fireEvent.click(screen.getByRole('button', { name: 'Expand' }));

        expect(screen.getByTestId('tool-sheet-body').className).toContain('max-h-[55vh]');
    });

    it('phone header lets the title shrink and keeps actions fixed', () => {
        setWidth(400);

        const { container } = render(<Harness />);

        const header = container.querySelector('header') as HTMLElement;

        expect(header.className).toContain('flex-nowrap');
        expect(header.className).toContain('min-w-0');
        expect(header.firstElementChild?.className).toMatch(/\bshrink$/);
        expect(header.firstElementChild?.className).not.toContain('shrink-0');
        expect(header.lastElementChild?.className).toContain('shrink-0');
        expect(screen.getByRole('heading', { name: 'Map' }).className).toContain('truncate');
    });

    it('sheets unmount with the editor', () => {
        setWidth(800);

        const { unmount } = render(<Harness />);

        fireEvent.click(screen.getByRole('button', { name: 'Tools' }));
        expect(document.querySelectorAll('[data-slot="side-sheet"]').length).toBe(2);

        unmount();

        expect(document.querySelectorAll('[data-slot="side-sheet"]').length).toBe(0);
    });

    it('sheets close when the viewport grows to desktop', () => {
        setWidth(800);
        render(<Harness />);
        fireEvent.click(screen.getByRole('button', { name: 'Tools' }));

        act(() => {
            setWidth(1100);
            listeners.forEach((fn) => fn());
        });

        expect(document.querySelectorAll('[data-slot="side-sheet"]').length).toBe(1);
    });
});
