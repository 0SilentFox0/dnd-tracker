// @vitest-environment happy-dom

import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const media = vi.hoisted(() => ({ wide: false }));

vi.mock('@/lib/hooks/common/device/useMediaQuery', () => ({
    useMediaQuery: () => media.wide,
}));

const fx = vi.hoisted(() => ({
    on: true,
    preloadFx: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/lib/hooks/battle/fx/useFxEnabled', () => ({
    useFxEnabled: () => ({
        enabled: fx.on,
        userEnabled: fx.on,
        motionAllowed: true,
        setEnabled: vi.fn(),
    }),
}));
vi.mock('@/components/fx/preload', () => ({ preloadFx: fx.preloadFx }));

import '@/components/systems/registry';
import { BattleScreen } from '@/components/battle/scene/BattleScreen';
import { ParticipantSide } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const MAP = { cols: 4, rows: 3, background: null, opacity: 0.3 };

const base = createMockParticipant();

const IMP = {
    ...base,
    basicInfo: {
        ...base.basicInfo,
        id: 'imp',
        name: 'Біс',
        side: ParticipantSide.ENEMY,
    },
    battleData: { ...base.battleData, reserved: true },
};

const openTools = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));

describe('BattleScreen', () => {
    function syncStorage(entries: Record<string, string> = {}) {
    window.localStorage.clear();

    for (const [k, v] of Object.entries(entries))
        window.localStorage.setItem(k, v);

    act(() => {
        window.dispatchEvent(
            new StorageEvent('storage', { storageArea: window.localStorage })
        );
    });
}

afterEach(cleanup);

    it('no longer exposes the retired scene tour target on the prepared screen', () => {
        const { wrapper } = fakeScene({ status: 'prepared', isDM: false });

        const { container } = render(<BattleScreen />, { wrapper });

        expect(
            container.querySelector('[data-tour="battle.scene"]')
        ).toBeNull();
    });

    it('the prepared screen shows why the battle did not start', () => {
        const { wrapper } = fakeScene({
            status: 'prepared',
            isDM: true,
            toastMessage: 'Server said no',
        });

        render(<BattleScreen />, { wrapper });

        expect(screen.getByRole('status').textContent).toBe('Server said no');
    });

    it('десктоп з картою: карта замість списків, журнал праворуч', async () => {
        media.wide = true;

        const { wrapper } = fakeScene({ isMyTurn: false, map: MAP });

        const { container } = render(<BattleScreen />, { wrapper });

        expect(
            await screen.findByRole('button', { name: 'Журнал' })
        ).toBeTruthy();
        expect(container.querySelector('[data-fx-clip]')).not.toBeNull();
        expect(screen.queryByText(/Союзники ·/)).toBeNull();
        expect(screen.queryByText(/Вороги ·/)).toBeNull();
    });

    it('десктоп з картою: перемикач «Колонки» показує списки без карти', async () => {
        media.wide = true;

        const { wrapper } = fakeScene({ isMyTurn: false, map: MAP });

        const { container } = render(<BattleScreen />, { wrapper });

        syncStorage();

        await screen.findByRole('button', { name: 'Журнал' });
        openTools();
        fireEvent.click(screen.getByRole('button', { name: 'Колонки' }));
        expect(screen.getByText(/Союзники ·/)).toBeTruthy();
        expect(screen.getByText(/Вороги ·/)).toBeTruthy();
        expect(container.querySelector('[data-fx-clip]')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Карта' }));
        expect(container.querySelector('[data-fx-clip]')).not.toBeNull();
    });

    it('десктоп, вигляд «Карта»: резерв у шторці з кнопкою введення; у «Колонках» ще й у списку', async () => {
        media.wide = true;

        const { wrapper, value } = fakeScene({
            isMyTurn: false,
            map: MAP,
            isDM: true,
            reserve: [IMP],
        });

        render(<BattleScreen />, { wrapper });

        syncStorage();
        openTools();
        fireEvent.click(await screen.findByRole('button', { name: /Резерв/ }));

        const group = (
            await screen.findAllByRole('region', { name: 'Резерв' })
        ).find((el) => el.textContent?.includes('Резерв (1)'));

        expect(group?.textContent).toContain('Резерв (1)');
        fireEvent.click(
            screen.getByRole('button', { name: 'Ввести в бій: Біс' })
        );
        expect(value.actions.reveal.mutate).toHaveBeenCalledWith({
            participantIds: ['imp'],
        });

        fireEvent.click(screen.getByRole('button', { name: 'Колонки' }));
        expect(
            screen.getAllByRole('button', { name: 'Ввести в бій: Біс' })
        ).toHaveLength(2);
    });

    it('телефон, вкладка «Карта»: кнопка «Резерв (N)» відкриває список; без резерву кнопки немає', async () => {
        media.wide = false;

        const { wrapper, value } = fakeScene({
            isMyTurn: false,
            map: MAP,
            isDM: true,
            reserve: [IMP],
        });

        render(<BattleScreen />, { wrapper });

        openTools();
        fireEvent.click(screen.getByRole('button', { name: /Резерв/ }));
        fireEvent.click(
            await screen.findByRole('button', { name: 'Ввести в бій: Біс' })
        );
        expect(value.actions.reveal.mutate).toHaveBeenCalledWith({
            participantIds: ['imp'],
        });

        cleanup();
        render(<BattleScreen />, {
            wrapper: fakeScene({ isMyTurn: false, map: MAP }).wrapper,
        });
        openTools();
        expect(screen.queryByRole('button', { name: /Резерв/ })).toBeNull();
    });

    it('десктоп без карти: перемикача немає', async () => {
        media.wide = true;

        const { wrapper } = fakeScene({ isMyTurn: false });

        render(<BattleScreen />, { wrapper });

        expect(await screen.findByText(/Союзники ·/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Колонки' })).toBeNull();
    });

    it('телефон з картою: вкладка «Карта» за замовчуванням, є «Союзники» і «Вороги»', () => {
        media.wide = false;

        const { wrapper } = fakeScene({ isMyTurn: false, map: MAP });

        const { container } = render(<BattleScreen />, { wrapper });

        expect(container.querySelector('[data-fx-clip]')).not.toBeNull();

        openTools();

        expect(
            screen
                .getByRole('button', { name: /Карта/ })
                .getAttribute('aria-pressed')
        ).toBe('true');

        fireEvent.click(screen.getByRole('button', { name: /Вороги/ }));

        expect(container.querySelector('[data-fx-clip]')).toBeNull();
        expect(
            screen
                .getByRole('button', { name: /Вороги/ })
                .getAttribute('aria-pressed')
        ).toBe('true');
    });

    it('наведення шаблону показує карту: десктоп у «Колонках» і телефон на вкладці «Вороги»', () => {
        const mapAim = {
            template: { shape: 'circle' as const, size: 10 },
            casterId: 'me',
            onAim: vi.fn(),
        };

        media.wide = true;

        const desk = render(<BattleScreen />, {
            wrapper: fakeScene({ isMyTurn: false, map: MAP, mapAim }).wrapper,
        });

        syncStorage({ 'battle-view-mode:b1': 'columns' });

        expect(desk.container.querySelector('[data-fx-clip]')).not.toBeNull();
        expect(window.localStorage.getItem('battle-view-mode:b1')).toBe(
            'columns'
        );
        desk.unmount();

        media.wide = false;

        render(<BattleScreen />, {
            wrapper: fakeScene({ isMyTurn: false, map: MAP, mapAim }).wrapper,
        });

        syncStorage();
        openTools();
        fireEvent.click(screen.getByRole('button', { name: /Вороги/ }));
        expect(
            screen
                .getByRole('button', { name: /Карта/ })
                .getAttribute('aria-pressed')
        ).toBe('true');
    });

    it('телефон без карти: вкладки Карта немає', () => {
        media.wide = false;

        const { wrapper } = fakeScene({ isMyTurn: false });

        const { container } = render(<BattleScreen />, { wrapper });

        openTools();

        expect(screen.queryByRole('button', { name: /Карта/ })).toBeNull();
        expect(container.querySelector('[data-fx-clip]')).toBeNull();
    });

    it('серверний HTML не містить обчисленої висоти шапки', () => {
        media.wide = false;

        const { wrapper: Wrapper } = fakeScene({ isMyTurn: false });

        const html = renderToString(
            <Wrapper>
                <BattleScreen />
            </Wrapper>
        );

        expect(html).not.toContain('- 0px)');
        expect(html).toContain('scene-full');
    });

    it('телефон, не мій хід: вкладки в «Інструментах», «Хід: …», без кнопок дій', () => {
        media.wide = false;

        const { wrapper } = fakeScene({ isMyTurn: false });

        render(<BattleScreen />, { wrapper });

        openTools();

        expect(screen.getByRole('button', { name: /Вороги/ })).toBeTruthy();
        expect(screen.getByText(/Хід:/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Атака/ })).toBeNull();
    });

    it('телефон, мій хід: док із діями', () => {
        media.wide = false;

        const { wrapper } = fakeScene({ isMyTurn: true });

        render(<BattleScreen />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: 'Дія' }));

        expect(screen.getByRole('button', { name: /Атака/ })).toBeTruthy();
    });

    it('десктоп: союзники і вороги поруч, журнал праворуч', async () => {
        media.wide = true;

        const { wrapper } = fakeScene({ isMyTurn: false });

        render(<BattleScreen />, { wrapper });

        expect(await screen.findByText(/Союзники ·/)).toBeTruthy();
        expect(screen.queryByRole('tab')).toBeNull();
        expect(screen.getByText(/Вороги ·/)).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Журнал' })).toBeTruthy();
    });

    it('завершений бій: банер «Бій завершено» замість «ходить», без дій — на телефоні й десктопі', async () => {
        for (const wide of [false, true]) {
            media.wide = wide;

            const { wrapper } = fakeScene({
                isMyTurn: false,
                status: 'completed',
            });

            render(<BattleScreen />, { wrapper });

            expect(
                (await screen.findAllByText('Бій завершено')).length
            ).toBeGreaterThan(0);
            expect(screen.queryByText(/ходить/)).toBeNull();
            expect(screen.queryByRole('button', { name: /Атака/ })).toBeNull();
            expect(
                screen.queryByText(/хід через|Дії стануть доступні/)
            ).toBeNull();

            cleanup();
        }
    });

    it('DM може скинути завершений бій, але не передати хід', async () => {
        media.wide = true;

        const { wrapper } = fakeScene({
            isDM: true,
            isMyTurn: false,
            status: 'completed',
        });

        render(<BattleScreen />, { wrapper });

        syncStorage({
            'dm-tools-mode': 'advanced',
            'dm-tools-layout': JSON.stringify({ activeTab: 'battle' }),
        });

        expect(
            await screen.findByRole('button', { name: 'Скинути бій' })
        ).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: 'Наступний хід' })
        ).toBeNull();
    });

    it('FX chunks are preloaded only while the player keeps FX on', async () => {
        media.wide = false;

        const { wrapper } = fakeScene({ isMyTurn: false });

        fx.on = false;
        fx.preloadFx.mockClear();
        render(<BattleScreen />, { wrapper });
        await new Promise((r) => setTimeout(r, 0));
        expect(fx.preloadFx).not.toHaveBeenCalled();
        cleanup();

        fx.on = true;
        render(<BattleScreen />, { wrapper });
        await vi.waitFor(() => expect(fx.preloadFx).toHaveBeenCalled());
    });

    it('телефон: журнал відкривається станом сцени (log.show)', () => {
        media.wide = false;

        const s = fakeScene({ isMyTurn: false });

        s.value.log = { ...s.value.log, open: true };

        render(<BattleScreen />, { wrapper: s.wrapper });

        expect(screen.getByRole('dialog')).toHaveTextContent('Журнал');
    });
});

describe('BattleScreen: вигляд гравця', () => {
    afterEach(cleanup);

    it('клавіша P перемикає режим лише для ДМ', () => {
        media.wide = false;

        const dm = fakeScene({ isDM: true });

        render(<BattleScreen />, { wrapper: dm.wrapper });
        fireEvent.keyDown(window, { code: 'KeyP' });
        expect(dm.value.playerView.toggle).toHaveBeenCalledTimes(1);
        cleanup();

        const player = fakeScene({ isDM: false });

        render(<BattleScreen />, { wrapper: player.wrapper });
        fireEvent.keyDown(window, { code: 'KeyP' });
        expect(player.value.playerView.toggle).not.toHaveBeenCalled();
    });

    it('FX-шар кидків лишається в режимі гравця (readOnly його не вимикає)', async () => {
        media.wide = false;
        fx.on = true;

        const s = fakeScene({ isDM: true });

        s.value.viewer = { ...s.value.viewer, isDM: false, readOnly: true };
        s.value.playerView = {
            available: true,
            enabled: true,
            toggle: vi.fn(),
        };

        const { container } = render(<BattleScreen />, { wrapper: s.wrapper });

        await vi.waitFor(() =>
            expect(container.querySelector('.fx-layer')).not.toBeNull()
        );
    });
});
