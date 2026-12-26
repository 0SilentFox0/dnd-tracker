// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LayerList } from '../LayerList';

import type { LayerEditing } from '@/lib/hooks/show';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

enableRealIntl();
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));
vi.mock('@/lib/hooks/show', () => ({
    useShowMediaSearch: () => ({
        options: [],
        loading: false,
        lookup: vi.fn(),
    }),
}));
vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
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

const drawing = (
    id: string,
    start: 'auto' | 'manual' = 'auto'
): SlideLayer => ({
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

const openMenu = (row: HTMLElement) =>
    fireEvent.pointerDown(
        row.querySelector('[aria-label="Дії з шаром"]') as HTMLElement,
        { button: 0, ctrlKey: false }
    );

const effect = (
    id: string,
    kind: 'rain' | 'darkness' = 'rain'
): SlideLayer => ({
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
        ).toEqual([
            'Приховані зони',
            'Малюнки',
            'Ефекти',
            'Накладки',
            'Атмосфера',
        ]);
    });

    it('labels an effect with its name and icon and moves it by bucket index', () => {
        const edit = make([effect('e1'), effect('e2')]);

        const [topRow, bottomRow] = screen.getAllByRole('group');

        expect(topRow.getAttribute('aria-label')).toBe('Дощ');
        expect(topRow.querySelector('svg')).not.toBeNull();

        openMenu(bottomRow);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Вище' }));

        expect(edit.actions.move).toHaveBeenCalledWith('e1', 1);
    });

    it('lists drawings above overlays and names them by type index', () => {
        make([image('i1'), drawing('d1'), image('i2')]);

        const names = screen
            .getAllByRole('group')
            .map((g) => g.getAttribute('aria-label'));

        expect(names).toEqual(['Малюнок 1', 'Накладка 2', 'Накладка 1']);
    });

    it('is one compact row: name, start chip, eye and a menu trigger', () => {
        make([effect('e1')]);

        const [row] = screen.getAllByRole('group');

        expect(row.className).toContain('h-9');
        expect(row.className).not.toContain('flex-wrap');
        expect(row.querySelectorAll('button')).toHaveLength(4);
        expect(row.querySelector('[aria-label="Вище"]')).toBeNull();
        expect(
            screen.getByRole('button', { name: 'Показується одразу' })
                .textContent
        ).toBe('Авто');
    });

    it('disables up on the top row of a bucket and moves otherwise', () => {
        const edit = make([image('i1'), image('i2')]);

        const [topRow, bottomRow] = screen.getAllByRole('group');

        openMenu(topRow);

        expect(
            screen
                .getByRole('menuitem', { name: 'Вище' })
                .getAttribute('aria-disabled')
        ).toBe('true');

        fireEvent.keyDown(document.activeElement as HTMLElement, {
            key: 'Escape',
        });
        openMenu(bottomRow);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Вище' }));

        expect(edit.actions.move).toHaveBeenCalledWith('i1', 1);
    });

    it('duplicates and removes from the menu', () => {
        const edit = make([image('i1')]);

        openMenu(screen.getByRole('group'));
        fireEvent.click(screen.getByRole('menuitem', { name: 'Дублювати' }));

        expect(edit.actions.duplicate).toHaveBeenCalledWith('i1');

        openMenu(screen.getByRole('group'));
        fireEvent.click(screen.getByRole('menuitem', { name: 'Видалити' }));

        expect(edit.actions.remove).toHaveBeenCalledWith('i1');
    });

    it('the preview eye is never pressed; hidden shows a muted EyeOff', () => {
        make([image('i1')], ['i1']);

        const eye = screen.getByRole('button', {
            name: 'Показати в редакторі',
        });

        expect(eye.getAttribute('aria-pressed')).not.toBe('true');
        expect(eye.className).not.toContain('hud-frame-lit');
        expect(eye.querySelector('svg')?.getAttribute('class')).toContain(
            'text-hud-muted'
        );
    });

    it('toggles start and preview visibility', () => {
        const edit = make([drawing('d1')]);

        fireEvent.click(
            screen.getByRole('button', { name: 'Показується одразу' })
        );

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

        expect(edit.actions.update).toHaveBeenCalledWith('i1', {
            name: 'Герб',
        });
    });

    const rename = (edit: LayerEditing, value: string, leave: (el: HTMLElement) => void) => {
        fireEvent.keyDown(screen.getByRole('group'), { key: 'F2' });

        const input = screen.getByLabelText('Назва шару');

        expect(document.activeElement).toBe(input);
        fireEvent.change(input, { target: { value } });
        leave(input);
        expect(screen.queryByLabelText('Назва шару')).toBeNull();

        return edit.actions.update;
    };

    it('F2 renames; leaving the field commits, an empty name brings the default back', () => {
        const edit = make([image('i1', 'Герб')]);

        expect(rename(edit, 'Щит', (el) => fireEvent.blur(el))).toHaveBeenLastCalledWith('i1', { name: 'Щит' });
        expect(rename(edit, '  ', (el) => fireEvent.blur(el))).toHaveBeenLastCalledWith('i1', { name: null });
    });

    it('Escape and an unchanged name change nothing', () => {
        const edit = make([image('i1', 'Герб')]);

        rename(edit, 'Щит', (el) => fireEvent.keyDown(el, { key: 'Escape' }));
        rename(edit, ' Герб ', (el) => fireEvent.keyDown(el, { key: 'Enter' }));

        expect(edit.actions.update).not.toHaveBeenCalled();
    });

    it('Alt+arrows on the row move it within the group and stop at its ends', () => {
        const edit = make([image('i1'), image('i2')]);

        const [top, bottom] = screen.getAllByRole('group');

        fireEvent.keyDown(top, { key: 'ArrowUp', altKey: true });
        fireEvent.keyDown(bottom, { key: 'ArrowDown', altKey: true });
        fireEvent.keyDown(bottom, { key: 'ArrowUp' });
        expect(edit.actions.move).not.toHaveBeenCalled();

        fireEvent.keyDown(top, { key: 'ArrowDown', altKey: true });
        expect(edit.actions.move).toHaveBeenLastCalledWith('i2', 0);
        fireEvent.keyDown(bottom, { key: 'ArrowUp', altKey: true });
        expect(edit.actions.move).toHaveBeenLastCalledWith('i1', 1);
    });

    it('shows the empty state and the phone hint', () => {
        make([]);

        expect(screen.getByText(/Ще немає шарів/)).toBeTruthy();
    });
});
