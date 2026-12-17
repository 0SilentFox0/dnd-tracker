// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CanvasToolPalette } from '../CanvasToolPalette';

import type { LayerEditing } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import {
    CANVAS_TOOL_KEYS,
    type CanvasToolId,
} from '@/lib/utils/show/layers/tools';

enableRealIntl();

afterEach(cleanup);

const NAMES: Record<CanvasToolId, string> = {
    select: 'Вибір',
    pen: 'Перо',
    line: 'Лінія',
    arrow: 'Стрілка',
    rect: 'Прямокутник',
    ellipse: 'Еліпс',
    text: 'Текст',
    eraser: 'Гумка',
    overlay: 'Накладка',
    zoneEffect: 'Зона ефекту',
    zoneReveal: 'Прихована зона',
};

const edit = (
    tool: CanvasToolId,
    blocked: CanvasToolId[] = [],
    zones: object = {}
) =>
    ({
        tools: { tool, setTool: vi.fn() },
        blocked: new Set(blocked),
        zones: {
            animate: false,
            canAnimate: true,
            toggleAnimate: vi.fn(),
            ...zones,
        },
    }) as unknown as LayerEditing;

const renderPalette = (e: LayerEditing) =>
    render(<CanvasToolPalette edit={e} />, { wrapper: IntlWrapper });

describe('CanvasToolPalette', () => {
    it.each(Object.keys(NAMES) as CanvasToolId[])(
        '%s tile has a name, an icon, a tooltip with hotkey',
        async (id: CanvasToolId) => {
            renderPalette(edit('select'));

            const button = screen.getByRole('button', { name: NAMES[id] });

            expect(button.querySelector('svg')).not.toBeNull();

            fireEvent.focus(button);

            expect(
                (await screen.findAllByText(new RegExp(NAMES[id]))).length
            ).toBeGreaterThan(0);
            expect(document.querySelector('kbd')?.textContent).toBe(
                CANVAS_TOOL_KEYS[id].replace('Key', '')
            );
        }
    );

    it('marks the active tool pressed and calls setTool on click', () => {
        const e = edit('pen');

        renderPalette(e);

        expect(
            screen
                .getByRole('button', { name: 'Перо' })
                .getAttribute('aria-pressed')
        ).toBe('true');

        fireEvent.click(screen.getByRole('button', { name: 'Лінія' }));

        expect(e.tools.setTool).toHaveBeenCalledWith('line');
    });

    it('disables blocked tools', () => {
        renderPalette(edit('select', ['overlay']));

        expect(
            (
                screen.getByRole('button', {
                    name: 'Накладка',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });

    it('renders 11 tools plus the Animation tile', () => {
        renderPalette(edit('select'));

        expect(screen.getAllByRole('button')).toHaveLength(12);
    });

    it('is one framed column with tools in group order and visible hotkeys', () => {
        renderPalette(edit('select'));

        const bar = screen.getByRole('toolbar');

        expect(bar.className).toContain('hud-frame-panel');
        expect(bar.className).toContain('hud-tool-col-v');
        expect(bar.children).toHaveLength(5);
        expect(
            screen
                .getAllByRole('button')
                .map((b) => b.getAttribute('aria-label'))
        ).toEqual([
            ...(
                [
                    'select',
                    'pen',
                    'line',
                    'arrow',
                    'rect',
                    'ellipse',
                    'text',
                    'eraser',
                    'overlay',
                    'zoneEffect',
                    'zoneReveal',
                ] as const
            ).map((id) => NAMES[id]),
            'Анімація',
        ]);
        expect(
            screen.getByRole('button', { name: NAMES.pen }).textContent
        ).toBe(CANVAS_TOOL_KEYS.pen.replace('Key', ''));
    });

    it('the Animation tile toggles and shows its hotkey', async () => {
        const e = edit('select', [], { animate: true });

        renderPalette(e);

        const tile = screen.getByRole('button', { name: 'Анімація' });

        expect(tile.getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(tile);

        expect(e.zones.toggleAnimate).toHaveBeenCalled();

        fireEvent.focus(tile);

        await screen.findAllByText(/Анімація/);

        expect(
            [...document.querySelectorAll('kbd')].map((k) => k.textContent)
        ).toContain('M');
    });

    it('disables the Animation tile with a hint under reduced motion', async () => {
        renderPalette(edit('select', [], { canAnimate: false }));

        const tile = screen.getByRole('button', { name: 'Анімація' });

        expect((tile as HTMLButtonElement).disabled).toBe(true);

        fireEvent.focus(tile);

        expect(
            (await screen.findAllByText(/зменшення руху/)).length
        ).toBeGreaterThan(0);
    });
});
