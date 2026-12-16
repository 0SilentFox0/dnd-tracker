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

type PaletteToolId = Exclude<CanvasToolId, 'zoneEffect' | 'zoneReveal'>;

const NAMES: Record<PaletteToolId, string> = {
    select: 'Вибір',
    pen: 'Перо',
    line: 'Лінія',
    arrow: 'Стрілка',
    rect: 'Прямокутник',
    ellipse: 'Еліпс',
    text: 'Текст',
    eraser: 'Гумка',
    overlay: 'Накладка',
};

const edit = (tool: CanvasToolId, blocked: CanvasToolId[] = []) =>
    ({
        tools: { tool, setTool: vi.fn() },
        blocked: new Set(blocked),
    }) as unknown as LayerEditing;

const renderPalette = (e: LayerEditing) =>
    render(<CanvasToolPalette edit={e} />, { wrapper: IntlWrapper });

describe('CanvasToolPalette', () => {
    it.each(Object.keys(NAMES) as PaletteToolId[])(
        '%s tile has a name, an icon, a tooltip with hotkey',
        async (id) => {
            renderPalette(edit('select'));

            const button = screen.getByRole('button', { name: NAMES[id] });

            expect(button.querySelector('svg')).not.toBeNull();

            fireEvent.focus(button);

            expect((await screen.findAllByText(new RegExp(NAMES[id]))).length).toBeGreaterThan(0);
            expect(document.querySelector('kbd')?.textContent).toBe(
                CANVAS_TOOL_KEYS[id].replace('Key', '')
            );
        }
    );

    it('marks the active tool pressed and calls setTool on click', () => {
        const e = edit('pen');

        renderPalette(e);

        expect(
            screen.getByRole('button', { name: 'Перо' }).getAttribute('aria-pressed')
        ).toBe('true');

        fireEvent.click(screen.getByRole('button', { name: 'Лінія' }));

        expect(e.tools.setTool).toHaveBeenCalledWith('line');
    });

    it('disables blocked tools', () => {
        renderPalette(edit('select', ['overlay']));

        expect(
            (screen.getByRole('button', { name: 'Накладка' }) as HTMLButtonElement).disabled
        ).toBe(true);
    });
});
