// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowLayerPanel } from '../ShowLayerPanel';

import type { LayerPanelModel } from '@/lib/hooks/show';
import type { SlideLayer } from '@/types/media/show-layers';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string, v?: { n?: number }) =>
        v?.n ? `${k}#${v.n}` : k,
}));

afterEach(cleanup);

const overlay = {
    id: 'l-img',
    type: 'image',
    start: 'manual',
    src: { kind: 'upload', url: 'u' },
} as unknown as SlideLayer;

const reveal = {
    id: 'l-rev',
    type: 'reveal',
    start: 'auto',
    shapes: [],
} as unknown as SlideLayer;

const storm = {
    id: 'l-storm',
    type: 'effect',
    kind: 'lightning',
    start: 'manual',
    intensity: 2,
} as unknown as SlideLayer;

const model = (rows: LayerPanelModel['rows']) => {
    const panel = { rows, toggle: vi.fn(), strike: vi.fn() };

    render(<ShowLayerPanel panel={panel} />);

    return panel;
};

describe('ShowLayerPanel', () => {
    it('lists rows in order with default names and toggles an off overlay on', () => {
        const panel = model([
            { layer: reveal, on: true, n: 1, hotkey: '1' },
            { layer: overlay, on: false, n: 1, hotkey: '2' },
        ]);

        const items = screen.getAllByRole('listitem');

        expect(items[0].textContent).toContain('names.reveal#1');
        expect(items[1].textContent).toContain('names.image#1');

        fireEvent.click(screen.getByRole('button', { name: 'show' }));

        expect(panel.toggle).toHaveBeenCalledWith('l-img', true);
    });

    it('a reveal row says open when covered and close when revealed', () => {
        model([{ layer: reveal, on: true, n: 1 }]);

        expect(screen.getByRole('button', { name: 'open' })).toBeTruthy();
        cleanup();

        model([{ layer: reveal, on: false, n: 1 }]);

        expect(screen.getByRole('button', { name: 'close' })).toBeTruthy();
    });

    it('a reveal row has a zone glyph and a distinct veil toggle', () => {
        model([{ layer: reveal, on: true, n: 1 }]);

        const typeIcon = screen.getByRole('listitem').querySelector('svg');

        const covered = screen.getByRole('button', { name: 'open' }).querySelector('svg');

        expect(typeIcon?.innerHTML).not.toBe(covered?.innerHTML);
        cleanup();

        model([{ layer: reveal, on: false, n: 1 }]);

        const open = screen.getByRole('button', { name: 'close' }).querySelector('svg');

        expect(open?.innerHTML).not.toBe(covered?.innerHTML);
    });

    it('a lightning row has a strike tile', () => {
        const panel = model([{ layer: storm, on: false, n: 1 }]);

        fireEvent.click(screen.getByRole('button', { name: 'strike.name' }));

        expect(panel.strike).toHaveBeenCalledWith('l-storm');
        expect(screen.getByText('effects.lightning')).toBeTruthy();
    });

    it('rows show their hotkey digit as visible text', () => {
        model([
            { layer: reveal, on: true, n: 1, hotkey: '1' },
            { layer: overlay, on: false, n: 1, hotkey: '2' },
        ]);

        const [first, second] = screen.getAllByRole('listitem');

        expect(first.firstElementChild?.textContent).toBe('1');
        expect(second.firstElementChild?.textContent).toBe('2');
    });

    it('group headers appear only for non-empty groups', () => {
        model([
            { layer: reveal, on: true, n: 1 },
            { layer: storm, on: false, n: 1 },
        ]);

        expect(
            screen.getAllByRole('heading').map((h) => h.textContent)
        ).toEqual(['groups.zones', 'groups.effects']);
    });

    it('shows the empty state', () => {
        model([]);

        expect(screen.getByText('empty')).toBeTruthy();
    });
});
