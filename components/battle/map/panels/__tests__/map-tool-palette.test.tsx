// @vitest-environment happy-dom

import { cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleMapPanel } from '../BattleMapPanel';

import '@/lib/test/install-systems';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { HudPartsContext } from '@/lib/hooks/battle-interface';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { HudParts } from '@/lib/utils/common/hud-layout/parts';

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemBattleUi: () => ({}),
    useSystemFx: () => undefined,
}));

// the tools are a lazy chunk in the app, here they are there at once
vi.mock('../LazyMapDmTools', () => import('../MapDmTools'));

enableRealIntl();

afterEach(() => {
    cleanup();
    localStorage.clear();
});

class RO {
    constructor(
        private cb: (
            entries: { contentRect: { width: number; height: number } }[]
        ) => void
    ) {}
    observe() {
        this.cb([{ contentRect: { width: 800, height: 600 } }]);
    }
    disconnect() {}
    unobserve() {}
}

vi.stubGlobal('ResizeObserver', RO);

const touch = vi.hoisted(() => ({ on: false }));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useCoarsePointer: () => touch.on,
}));

function panel(
    isDM: boolean,
    opts: { playerView?: boolean; parts?: HudParts } = {}
) {
    const scene = fakeScene({
        isDM,
        playerView: opts.playerView,
        map: { cols: 10, rows: 5, background: null, opacity: 0.3 },
    });

    scene.me.battleData.position = { x: 0, y: 0 };
    scene.gob.battleData.position = { x: 5, y: 2 };

    const Wrapper = scene.wrapper;

    const onBusyChange = vi.fn();

    const tree = (parts?: HudParts) => (
        <Wrapper>
            <TooltipProvider>
                <HudPartsContext value={parts}>
                    <BattleMapPanel onBusyChange={onBusyChange} />
                </HudPartsContext>
            </TooltipProvider>
        </Wrapper>
    );

    const view = render(tree(opts.parts));

    const setParts = (parts: HudParts) => view.rerender(tree(parts));

    return { ...view, onBusyChange, setParts };
}

const tile = (view: ReturnType<typeof panel>, name: string) =>
    view.getByRole('button', { name });

const openGroup = (view: ReturnType<typeof render>, name: string) => {
    const button = view.getByRole('button', { name });

    if (button.getAttribute('aria-expanded') !== 'true')
        fireEvent.click(button);
};

const flyoutOf = (view: ReturnType<typeof render>, name: string) =>
    view.getByRole('group', { name });

const hud = (view: ReturnType<typeof panel>) =>
    view.container.querySelector('[data-slot="brush-hud"]');

const busyValues = (view: ReturnType<typeof panel>) =>
    view.onBusyChange.mock.calls.map(([v]) => v);

beforeEach(() => {
    touch.on = false;
    localStorage.clear();
});

describe('BattleMapPanel palette', () => {
    it('simple mode: place and draw groups, no advanced ones', () => {
        const view = panel(true);

        expect(tile(view, 'Поставити')).toBeTruthy();
        expect(view.queryByRole('button', { name: 'Стерти' })).toBeNull();

        openGroup(view, 'Малювання');

        for (const name of ['Непрохідне', 'Складна', 'Небезпека', 'Стерти'])
            expect(tile(view, name)).toBeTruthy();

        for (const name of ['Барʼєр', 'Стіни й двері', 'Карта'])
            expect(view.queryByRole('button', { name })).toBeNull();

        openGroup(view, 'Середовище');
        expect(tile(view, 'Погода')).toBeTruthy();
        expect(tile(view, 'Світло')).toBeTruthy();
        expect(view.queryByRole('button', { name: 'Туман' })).toBeNull();
    });

    it('advanced mode adds the zone, edge, fog and map groups', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');

        const view = panel(true);

        openGroup(view, 'Середовище');
        expect(tile(view, 'Туман')).toBeTruthy();

        openGroup(view, 'Малювання');
        for (const name of ['Барʼєр', 'Стерти зону'])
            expect(tile(view, name)).toBeTruthy();

        openGroup(view, 'Стіни й двері');
        expect(tile(view, 'Стіна')).toBeTruthy();
        expect(view.queryByRole('group', { name: 'Малювання' })).toBeNull();

        openGroup(view, 'Карта');
        for (const name of ['Фон', 'Рух'])
            expect(tile(view, name)).toBeTruthy();
    });

    it('weather opens its picker card and closes the flyout', () => {
        const view = panel(true);

        openGroup(view, 'Середовище');
        fireEvent.click(tile(view, 'Погода'));

        expect(view.queryByRole('group', { name: 'Середовище' })).toBeNull();
        expect(tile(view, 'Середовище').className).toContain('hud-frame-lit');
        expect(view.getByRole('button', { name: 'Дощ' })).toBeTruthy();
        expect(hud(view)).toBeNull();
    });

    it('ambient light opens the level picker with the grid opacity slider', () => {
        const view = panel(true);

        openGroup(view, 'Середовище');
        fireEvent.click(tile(view, 'Світло'));

        expect(view.getByRole('button', { name: 'Темрява' })).toBeTruthy();
        expect(
            view.container.querySelector('input[type="range"]')
        ).toBeTruthy();
    });

    it('the look group switches floor painting and lamps, with the HUD naming the tool', () => {
        const view = panel(true);

        openGroup(view, 'Вигляд');
        fireEvent.click(tile(view, 'Лампи'));

        expect(hud(view)?.textContent).toContain('Лампи');
        expect(busyValues(view).at(-1)).toBe(true);
        expect(view.getByText('Смолоскип')).toBeTruthy();

        openGroup(view, 'Вигляд');
        fireEvent.click(tile(view, 'Підлога'));
        expect(hud(view)?.textContent).toContain('Підлога');
        expect(view.getByRole('button', { name: 'Скинути' })).toBeTruthy();
    });

    it('flyouts start closed and only one is open at a time', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');

        const view = panel(true);

        expect(view.queryAllByRole('group')).toHaveLength(0);

        openGroup(view, 'Малювання');
        expect(flyoutOf(view, 'Малювання')).toBeTruthy();
        expect(tile(view, 'Малювання').getAttribute('aria-expanded')).toBe(
            'true'
        );

        openGroup(view, 'Карта');
        expect(view.queryByRole('group', { name: 'Малювання' })).toBeNull();
        expect(flyoutOf(view, 'Карта')).toBeTruthy();

        fireEvent.click(tile(view, 'Карта'));
        expect(view.queryAllByRole('group')).toHaveLength(0);
    });

    it('place is a direct toggle without a flyout', () => {
        const view = panel(true);

        expect(
            tile(view, 'Поставити').getAttribute('aria-expanded')
        ).toBeNull();
        expect(
            tile(view, 'Поставити').getAttribute('aria-haspopup')
        ).toBeNull();
    });

    it('picking a tool closes the flyout and the group shows the brush', () => {
        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Небезпека'));

        expect(view.queryByRole('group', { name: 'Малювання' })).toBeNull();

        const group = tile(view, 'Малювання');

        expect(group.className).toContain('hud-frame-lit');
        expect(group.querySelector('svg.lucide-flame')).toBeTruthy();
        expect(hud(view)?.textContent).toContain('Небезпека');
    });

    it('Escape closes the flyout first and ends the brush on the second press', () => {
        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Небезпека'));
        openGroup(view, 'Малювання');

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(view.queryByRole('group', { name: 'Малювання' })).toBeNull();
        expect(busyValues(view).at(-1)).toBe(true);

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(busyValues(view).at(-1)).toBe(false);
    });

    it('an outside pointerdown closes the flyout', () => {
        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.pointerDown(document.body);

        expect(view.queryByRole('group', { name: 'Малювання' })).toBeNull();
    });

    it('the open settings card moves aside for a flyout and does not close it', () => {
        const view = panel(true);

        openGroup(view, 'Середовище');
        fireEvent.click(tile(view, 'Погода'));

        const card = view.container.querySelector('[data-slot="brush-settings-card"]')!;

        const palette = view.container.querySelector('[data-tour="battle.map-tools"]')!;

        expect(palette.hasAttribute('data-flyout-open')).toBe(false);

        openGroup(view, 'Малювання');
        expect(palette.hasAttribute('data-flyout-open')).toBe(true);
        expect(card.previousElementSibling).toBe(palette);

        fireEvent.pointerDown(card);
        expect(flyoutOf(view, 'Малювання')).toBeTruthy();
    });

    it('ArrowRight opens a group and moves focus into it', () => {
        const view = panel(true);

        const group = tile(view, 'Малювання');

        group.focus();
        fireEvent.keyDown(group, { key: 'ArrowRight' });

        expect(document.activeElement).toBe(
            flyoutOf(view, 'Малювання').querySelector('button')
        );
    });

    it('players get no palette', () => {
        const view = panel(false);

        expect(view.queryByRole('button', { name: 'Поставити' })).toBeNull();
        expect(view.queryByRole('toolbar')).toBeNull();
    });

    it('player view hides the palette for the DM too', () => {
        const view = panel(true, { playerView: true });

        expect(view.queryByRole('button', { name: 'Поставити' })).toBeNull();
    });

    it('place toggles with a visible pressed state and is busy', () => {
        const view = panel(true);

        fireEvent.click(tile(view, 'Поставити'));

        expect(tile(view, 'Поставити').getAttribute('aria-pressed')).toBe(
            'true'
        );
        expect(busyValues(view).at(-1)).toBe(true);
    });

    it('hazard opens the card with name, dice and type', () => {
        const view = panel(true);

        expect(
            view.queryByRole('textbox', { name: 'Підпис небезпеки' })
        ).toBeNull();

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Небезпека'));

        const label = view.getByRole('textbox', {
            name: 'Підпис небезпеки',
        }) as HTMLInputElement;

        expect(label.placeholder).toBe('Небезпечна зона');
        expect(
            view.getByRole('textbox', { name: 'Шкода (кубики)' })
        ).toBeTruthy();
        expect(view.getByText('Тип')).toBeTruthy();
    });

    it('barrier clamps the rounds field', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');

        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Барʼєр'));
        fireEvent.change(view.getByRole('textbox', { name: 'Раундів' }), {
            target: { value: '35' },
        });
        fireEvent.blur(view.getByRole('textbox', { name: 'Раундів' }));

        expect(
            (view.getByRole('textbox', { name: 'Раундів' }) as HTMLInputElement)
                .value
        ).toBe('20');
    });

    it('the brush HUD finishes the brush via Done and Esc', () => {
        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Небезпека'));
        expect(hud(view)?.textContent).toContain('Небезпека');
        expect(busyValues(view).at(-1)).toBe(true);

        fireEvent.click(view.getByRole('button', { name: 'Готово' }));
        expect(busyValues(view).at(-1)).toBe(false);
        expect(hud(view)).toBeNull();

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Небезпека'));
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(busyValues(view).at(-1)).toBe(false);
    });

    it('collapsing the palette keeps the active brush', () => {
        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Небезпека'));
        expect(busyValues(view).at(-1)).toBe(true);

        fireEvent.click(view.getByRole('button', { name: 'Сховати палітру' }));

        expect(busyValues(view).at(-1)).toBe(true);
        expect(view.getByRole('button', { name: 'Палітра' })).toBeTruthy();
    });

    it('touch devices get no edges group', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');
        touch.on = true;

        const view = panel(true);

        expect(
            view.queryByRole('button', { name: 'Стіни й двері' })
        ).toBeNull();

        openGroup(view, 'Малювання');
        expect(tile(view, 'Барʼєр')).toBeTruthy();
    });

    it('a map linked to a library map disables the wall edge tile with a hint', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');

        const scene = fakeScene({
            isDM: true,
            map: { cols: 10, rows: 5, background: null, opacity: 0.3 },
            mapRef: { mapId: 'm1', version: 1 },
        });

        scene.me.battleData.position = { x: 0, y: 0 };

        const Wrapper = scene.wrapper;

        const view = render(
            <Wrapper>
                <TooltipProvider>
                    <BattleMapPanel />
                </TooltipProvider>
            </Wrapper>
        );

        openGroup(view, 'Стіни й двері');

        expect(
            (view.getByRole('button', { name: 'Стіна' }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
        expect(
            (
                view.getByRole('button', {
                    name: 'Зруйнувати',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false);
    });
});

describe('BattleMapPanel palette content set by the layout', () => {
    it('drops a hidden group and follows the stored order', () => {
        const view = panel(true, {
            parts: {
                palette: {
                    order: ['environment', 'place'],
                    hidden: ['draw'],
                },
            },
        });

        expect(view.queryByRole('button', { name: 'Малювання' })).toBeNull();

        const buttons = within(view.getByRole('toolbar'))
            .getAllByRole('button')
            .map((el) => el.getAttribute('aria-label'));

        expect(buttons.slice(0, 2)).toEqual(['Середовище', 'Поставити']);
    });

    it('shows a hidden group only while its tool is in hand', () => {
        const view = panel(true);

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Стерти'));
        view.setParts({ palette: { hidden: ['draw'] } });

        expect(tile(view, 'Малювання')).toBeTruthy();

        openGroup(view, 'Малювання');
        fireEvent.click(tile(view, 'Стерти'));

        expect(view.queryByRole('button', { name: 'Малювання' })).toBeNull();
    });

    it('draws the available groups when this map has none of the visible ones', () => {
        const view = panel(true, {
            parts: {
                palette: {
                    hidden: [
                        'place',
                        'draw',
                        'environment',
                        'look',
                        'map',
                        'mode',
                    ],
                },
            },
        });

        expect(tile(view, 'Поставити')).toBeTruthy();
        expect(tile(view, 'Малювання')).toBeTruthy();
    });
});
