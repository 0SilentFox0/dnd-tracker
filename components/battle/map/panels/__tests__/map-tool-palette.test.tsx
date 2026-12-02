// @vitest-environment happy-dom

import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleMapPanel } from '../BattleMapPanel';

import '@/lib/test/install-systems';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemFx: () => undefined,
}));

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

function panel(isDM: boolean, opts: { playerView?: boolean } = {}) {
    const scene = fakeScene({
        isDM,
        playerView: opts.playerView,
        map: { cols: 10, rows: 5, background: null, opacity: 0.3 },
    });

    scene.me.battleData.position = { x: 0, y: 0 };
    scene.gob.battleData.position = { x: 5, y: 2 };

    const Wrapper = scene.wrapper;

    const onBusyChange = vi.fn();

    const view = render(
        <Wrapper>
            <TooltipProvider>
                <BattleMapPanel onBusyChange={onBusyChange} />
            </TooltipProvider>
        </Wrapper>
    );

    return { ...view, onBusyChange };
}

const tile = (view: ReturnType<typeof panel>, name: string) =>
    view.getByRole('button', { name });

const hud = (view: ReturnType<typeof panel>) =>
    view.container.querySelector('[data-slot="brush-hud"]');

const busyValues = (view: ReturnType<typeof panel>) =>
    view.onBusyChange.mock.calls.map(([v]) => v);

beforeEach(() => {
    touch.on = false;
    localStorage.clear();
});

describe('BattleMapPanel palette', () => {
    it('simple mode: five tools, no advanced ones', () => {
        const view = panel(true);

        for (const name of [
            'Поставити',
            'Непрохідне',
            'Складна',
            'Небезпека',
            'Стерти',
        ])
            expect(tile(view, name)).toBeTruthy();

        expect(view.queryByRole('button', { name: 'Барʼєр' })).toBeNull();
        expect(view.queryByRole('button', { name: 'Туман' })).toBeNull();
    });

    it('advanced mode adds the zone, edge and fog tools', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');

        const view = panel(true);

        for (const name of ['Барʼєр', 'Стерти зону', 'Стіна', 'Туман'])
            expect(tile(view, name)).toBeTruthy();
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

        expect(view.queryByRole('textbox', { name: 'Підпис небезпеки' })).toBeNull();

        fireEvent.click(tile(view, 'Небезпека'));

        const label = view.getByRole('textbox', {
            name: 'Підпис небезпеки',
        }) as HTMLInputElement;

        expect(label.placeholder).toBe('Небезпечна зона');
        expect(view.getByRole('textbox', { name: 'Шкода (кубики)' })).toBeTruthy();
        expect(view.getByText('Тип')).toBeTruthy();
    });

    it('barrier clamps the rounds field', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');

        const view = panel(true);

        fireEvent.click(tile(view, 'Барʼєр'));
        fireEvent.change(view.getByRole('textbox', { name: 'Раундів' }), {
            target: { value: '35' },
        });

        expect(
            (view.getByRole('textbox', { name: 'Раундів' }) as HTMLInputElement)
                .value
        ).toBe('20');
    });

    it('the brush HUD finishes the brush via Done and Esc', () => {
        const view = panel(true);

        fireEvent.click(tile(view, 'Небезпека'));
        expect(hud(view)?.textContent).toContain('Небезпека');
        expect(busyValues(view).at(-1)).toBe(true);

        fireEvent.click(view.getByRole('button', { name: 'Готово' }));
        expect(busyValues(view).at(-1)).toBe(false);
        expect(hud(view)).toBeNull();

        fireEvent.click(tile(view, 'Небезпека'));
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(busyValues(view).at(-1)).toBe(false);
    });

    it('hiding the palette with an active brush stops the tool', () => {
        const view = panel(true);

        fireEvent.click(tile(view, 'Небезпека'));
        expect(busyValues(view).at(-1)).toBe(true);

        fireEvent.click(view.getByRole('button', { name: 'Сховати палітру' }));

        expect(busyValues(view).at(-1)).toBe(false);
        expect(view.getByRole('button', { name: 'Палітра' })).toBeTruthy();
        expect(hud(view)).toBeNull();

        fireEvent.click(view.getByRole('button', { name: 'Палітра' }));
        expect(tile(view, 'Небезпека').getAttribute('aria-pressed')).toBe(
            'false'
        );
    });

    it('touch devices get no edge tiles', () => {
        localStorage.setItem('dm-tools-mode', 'advanced');
        touch.on = true;

        const view = panel(true);

        expect(view.queryByRole('button', { name: 'Стіна' })).toBeNull();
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

        expect(
            (view.getByRole('button', { name: 'Стіна' }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
        expect(
            (view.getByRole('button', { name: 'Зруйнувати' }) as HTMLButtonElement)
                .disabled
        ).toBe(false);
    });
});
