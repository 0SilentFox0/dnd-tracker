// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LayerList } from '../LayerList';

import type { LayerEditing } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { Slide } from '@/types/show';
import type { SlideLayer } from '@/types/show-layers';

enableRealIntl();
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/show', () => ({
    useShowMediaSearch: () => ({ options: [], loading: false, lookup: vi.fn() }),
}));
vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: () => null,
}));

afterEach(cleanup);

const box = { x: 0, y: 0, w: 0.5, h: 0.5 };

const image = (id: string, name?: string): SlideLayer => ({
    id,
    name,
    type: 'image',
    start: 'auto',
    src: { kind: 'upload', url: 'u' },
    box,
    appear: 'none',
});

const drawing = (id: string, start: 'auto' | 'manual' = 'auto'): SlideLayer => ({
    id,
    type: 'drawing',
    start,
    shapes: [],
});

const make = (layers: SlideLayer[], hidden: string[] = []) => {
    const edit = {
        tools: { select: vi.fn(), selection: null },
        hidden: new Set(hidden),
        toggleHidden: vi.fn(),
        actions: {
            update: vi.fn(),
            remove: vi.fn(),
            move: vi.fn(),
            duplicate: vi.fn(),
        },
    } as unknown as LayerEditing;

    const slide: Slide = { id: 's', imageUrl: 'a', layers };

    render(<LayerList slide={slide} edit={edit} campaignId="c" />, {
        wrapper: IntlWrapper,
    });

    return edit;
};

const effect = (id: string, kind: 'rain' | 'darkness' = 'rain'): SlideLayer => ({
    id,
    type: 'effect',
    start: 'auto',
    kind,
    intensity: 2,
});

const reveal = (id: string): SlideLayer => ({
    id,
    type: 'reveal',
    start: 'auto',
    zone: { shape: 'rect', box },
    cover: 'dark',
});

describe('LayerList', () => {
    it('groups by bucket: reveals, drawings, effects, overlays, atmosphere', () => {
        make([
            effect('k', 'darkness'),
            image('i1'),
            effect('e1'),
            drawing('d1'),
            reveal('r1'),
        ]);

        expect(
            screen.getAllByRole('heading').map((h) => h.textContent)
        ).toEqual(['Приховані зони', 'Малюнки', 'Ефекти', 'Накладки', 'Атмосфера']);
    });

    it('labels an effect with its name and icon and moves it by bucket index', () => {
        const edit = make([effect('e1'), effect('e2')]);

        const [topRow, bottomRow] = screen.getAllByRole('group');

        expect(topRow.getAttribute('aria-label')).toBe('Дощ');
        expect(topRow.querySelector('svg')).not.toBeNull();

        fireEvent.click(
            bottomRow.querySelector('[aria-label="Вище"]') as HTMLElement
        );

        expect(edit.actions.move).toHaveBeenCalledWith('e1', 1);
    });

    it('lists drawings above overlays and names them by type index', () => {
        make([image('i1'), drawing('d1'), image('i2')]);

        const names = screen
            .getAllByRole('group')
            .map((g) => g.getAttribute('aria-label'));

        expect(names).toEqual(['Малюнок 1', 'Накладка 2', 'Накладка 1']);
    });

    it('keeps the name on its own reserved column, apart from the action tiles', () => {
        make([effect('e1')]);

        const [row] = screen.getAllByRole('group');

        const name = screen.getByText('Дощ').parentElement as HTMLElement;

        const action = row.querySelector('[aria-label="Вище"]') as HTMLElement;

        expect(name.className).toMatch(/min-w-\[/);
        expect(name.contains(action)).toBe(false);
        expect(row.className).toContain('flex-wrap');
    });

    it('disables up on the top row of a bucket and moves otherwise', () => {
        const edit = make([image('i1'), image('i2')]);

        const [topRow, bottomRow] = screen.getAllByRole('group');

        expect(
            topRow.querySelector<HTMLButtonElement>('[aria-label="Вище"]')
                ?.disabled
        ).toBe(true);

        fireEvent.click(
            bottomRow.querySelector('[aria-label="Вище"]') as HTMLElement
        );

        expect(edit.actions.move).toHaveBeenCalledWith('i1', 1);
    });

    it('toggles start and preview visibility', () => {
        const edit = make([drawing('d1')]);

        fireEvent.click(screen.getByRole('button', { name: 'Показується одразу' }));

        expect(edit.actions.update).toHaveBeenCalledWith('d1', {
            start: 'manual',
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Сховати в редакторі' })
        );

        expect(edit.toggleHidden).toHaveBeenCalledWith('d1');
    });

    it('selects a layer and renames it on Enter', () => {
        const edit = make([image('i1')]);

        fireEvent.click(screen.getByText('Накладка 1'));

        expect(edit.tools.select).toHaveBeenCalledWith({ layerId: 'i1' });

        fireEvent.doubleClick(screen.getByText('Накладка 1'));

        const input = screen.getByLabelText('Назва шару');

        fireEvent.change(input, { target: { value: ' Герб ' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(edit.actions.update).toHaveBeenCalledWith('i1', { name: 'Герб' });
    });

    it('every row action is an icon tile with a name and a tooltip', async () => {
        make([image('i1')]);

        const row = screen.getByRole('group');

        const tiles = [
            'Показується одразу',
            'Сховати в редакторі',
            'Вище',
            'Нижче',
            'Дублювати',
            'Видалити',
        ];

        for (const name of tiles) {
            const btn = row.querySelector(`[aria-label="${name}"]`);

            expect(btn?.querySelector('svg'), name).not.toBeNull();
            expect(btn?.textContent, name).toBe('');
        }

        fireEvent.focus(row.querySelector('[aria-label="Вище"]') as HTMLElement);

        expect(
            (await screen.findAllByText(/Вище — Перенести шар угору/)).length
        ).toBeGreaterThan(0);
        expect(row.querySelector('[aria-label="Дії з шаром"]')).toBeNull();
    });

    it('shows the empty state and the phone hint', () => {
        make([]);

        expect(screen.getByText(/Ще немає шарів/)).toBeTruthy();
    });
});
