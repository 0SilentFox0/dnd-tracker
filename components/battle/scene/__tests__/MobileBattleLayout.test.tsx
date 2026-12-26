// @vitest-environment happy-dom

import { useEffect } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/lib/hooks/common/device/useMediaQuery', () => ({
    useMediaQuery: () => false,
}));

const mounts = vi.hoisted(() => ({ n: 0 }));

vi.mock('@/components/battle/turn/MyTurnControls', () => ({
    MyTurnControls: ({ dock }: { dock?: boolean }) => {
        useEffect(() => {
            mounts.n += 1;
        }, []);

        return <div data-testid="my-turn" data-dock={dock ? 'y' : 'n'} />;
    },
}));
vi.mock('@/components/audio/AudioDock', () => ({ AudioDock: () => null }));
vi.mock('@/components/battle/map/panels/BattleMapPanel', () => ({
    BattleMapPanel: () => <div data-testid="map" />,
}));
vi.mock('@/components/battle/map/bubble/TokenBubble', () => ({
    TokenBubble: () => null,
}));
vi.mock('@/components/battle/participants/hero/HeroCluster', () => ({
    HeroCluster: () => null,
}));
vi.mock('@/components/battle/participants/InitiativeTrack', () => ({
    InitiativeTrack: () => <div data-testid="initiative-track" />,
}));
vi.mock('@/components/battle/participants/ParticipantList', () => ({
    ParticipantList: ({ side }: { side: string }) => (
        <div data-testid={`list-${side}`} />
    ),
}));
vi.mock('@/components/battle/dm/DmPanel', () => ({
    DmPanel: () => <div data-testid="dm-panel" />,
}));

import '@/components/systems/registry';
import { MobileBattleLayout } from '@/components/battle/scene/layout/MobileBattleLayout';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const openSettings = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));

const MAP = { cols: 8, rows: 4, background: null, opacity: 0.3 };

afterEach(() => {
    cleanup();
    mounts.n = 0;
    localStorage.clear();
});

describe('MobileBattleLayout', () => {
    it('hero turn: the dock is mounted in dock mode, the old strip is gone', () => {
        const { wrapper } = fakeScene({ isMyTurn: true, map: MAP });

        const { container } = render(<MobileBattleLayout />, { wrapper });

        expect(screen.getByTestId('my-turn').dataset.dock).toBe('y');
        expect(screen.getByTestId('map')).toBeTruthy();
        expect(container.querySelector('[data-map-strip-slot]')).toBeNull();
    });

    it('MyTurnControls is not remounted by drawers or a view change', () => {
        const { wrapper } = fakeScene({ isMyTurn: true, map: MAP });

        render(<MobileBattleLayout />, { wrapper });

        expect(mounts.n).toBe(1);

        openSettings();
        fireEvent.click(screen.getByRole('button', { name: /Вороги/ }));
        expect(screen.getByTestId('list-enemy')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /Карта/ }));
        expect(screen.getByTestId('map')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Журнал' }));
        fireEvent.click(screen.getByRole('button', { name: 'Журнал' }));

        expect(mounts.n).toBe(1);
    });

    it('initiative is not inline; its button opens it in a dialog', () => {
        const { wrapper } = fakeScene({ map: MAP });

        render(<MobileBattleLayout />, { wrapper });

        expect(screen.queryByTestId('initiative-track')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', { name: 'Черга ініціативи' })
        );

        expect(screen.getByRole('dialog')).toBeTruthy();
        expect(screen.getByTestId('initiative-track')).toBeTruthy();
    });

    it('the DM panel and its reopen button exist only for the DM', async () => {
        const dm = fakeScene({ isDM: true, map: MAP });

        render(<MobileBattleLayout />, { wrapper: dm.wrapper });

        expect(
            await screen.findByRole('button', { name: 'Панель ведучого' })
        ).toBeTruthy();
        expect(await screen.findByTestId('dm-panel')).toBeTruthy();

        cleanup();

        const player = fakeScene({ isDM: false, map: MAP });

        render(<MobileBattleLayout />, { wrapper: player.wrapper });

        expect(
            screen.queryByRole('button', { name: 'Панель ведучого' })
        ).toBeNull();
        expect(screen.queryByTestId('dm-panel')).toBeNull();
    });

    it('a battle without a map shows participant lists, not an empty stage', () => {
        const { wrapper } = fakeScene({ isMyTurn: true });

        render(<MobileBattleLayout />, { wrapper });

        expect(screen.queryByTestId('map')).toBeNull();
        expect(screen.getByTestId('list-enemy')).toBeTruthy();

        openSettings();
        fireEvent.click(screen.getByRole('button', { name: /Союзники/ }));

        expect(screen.getByTestId('list-ally')).toBeTruthy();
    });

    it('settings and log are always on the stage, not behind a menu', () => {
        const { wrapper } = fakeScene({ isDM: true, map: MAP });

        render(<MobileBattleLayout />, { wrapper });

        expect(screen.getByRole('button', { name: 'Налаштування' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Журнал' })).toBeTruthy();
        expect(screen.queryByLabelText('Меню')).toBeNull();
    });

    it('every tool of the top row takes a tap, the call button included', () => {
        const { wrapper } = fakeScene({ map: MAP });

        render(<MobileBattleLayout />, { wrapper });

        const row = screen.getByRole('button', { name: 'Журнал' }).parentElement;

        expect(row?.classList).toContain('pointer-events-none');
        expect(row?.classList).toContain('*:pointer-events-auto');
    });

    it('player view hides DM UI and keeps log and settings', () => {
        const { wrapper } = fakeScene({
            playerView: true,
            isMyTurn: true,
            map: MAP,
        });

        const { container } = render(<MobileBattleLayout />, { wrapper });

        expect(
            screen.queryByRole('button', { name: 'Панель ведучого' })
        ).toBeNull();
        expect(screen.queryByTestId('dm-panel')).toBeNull();
        expect(screen.getByRole('button', { name: 'Журнал' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Налаштування' })).toBeTruthy();
        expect(container.querySelector('[data-slot="action-dock"]')).toBeNull();
    });
});
