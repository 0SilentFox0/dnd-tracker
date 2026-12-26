// @vitest-environment happy-dom

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const media = vi.hoisted(() => ({ wide: false }));

vi.mock('@/lib/hooks/common/device/useMediaQuery', () => ({
    useMediaQuery: () => media.wide,
}));
vi.mock('@/lib/hooks/battle/fx/useFxEnabled', () => ({
    useFxEnabled: () => ({
        enabled: true,
        userEnabled: true,
        motionAllowed: true,
        setEnabled: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/battles', async (orig) => ({
    ...(await orig<object>()),
    useBattleSummary: () => ({
        data: undefined,
        isPending: true,
        isLoading: true,
        isError: false,
    }),
}));
vi.mock('@/components/fx/preload', () => ({
    preloadFx: () => Promise.resolve(),
}));

import '@/components/systems/registry';
import { BattleScreen } from '@/components/battle/scene/BattleScreen';
import {
    fakeScene,
    type FakeSceneOptions,
} from '@/lib/hooks/battle/__tests__/fake-scene';
import {
    resetHudVisibility,
    toggleHudBlock,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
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

const MAP = { cols: 4, rows: 3, background: null, opacity: 0.3 };

beforeEach(() => resetHudVisibility());

afterEach(cleanup);

function mount(opts: FakeSceneOptions) {
    const s = fakeScene({ map: MAP, ...opts });

    [s.me, s.gob, s.ally].forEach((p, i) => {
        p.battleData.position = { x: i, y: 1 };
    });

    return { ...s, ...render(<BattleScreen />, { wrapper: s.wrapper }) };
}

describe.each([
    ['desktop', true],
    ['phone', false],
])('DM player view round trip on %s', (_, wide) => {
    beforeEach(() => {
        media.wide = wide;
    });

    it.each([
        ['default HUD', () => undefined],
        ['folded DM panel', () => toggleHudBlock('dm')],
    ])('player view keeps settings and the toggle reachable (%s)', async (_n, prep) => {
        prep();

        const s = mount({ playerView: true });

        fireEvent.click(await screen.findByRole('button', { name: 'Налаштування' }));

        const toggle = await screen.findByRole('button', {
            name: 'Вигляд гравця: увімк.',
        });

        fireEvent.click(toggle);
        expect(s.value.playerView.toggle).toHaveBeenCalledOnce();
        expect(screen.queryByRole('button', { name: 'Інструменти ДМ' })).toBeNull();
    });

    it('back in DM mode the DM controls and the toggle are present again', async () => {
        const s = mount({ isDM: true });

        expect(
            await screen.findByRole('button', { name: 'Налаштування' })
        ).toBeTruthy();

        if (wide)
            await waitFor(() =>
                expect(
                    document.querySelector('[data-slot="dm-tools-drawer"]')
                ).not.toBeNull()
            );
        else
            expect(
                screen.getByRole('button', { name: 'Панель ведучого' })
            ).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));

        fireEvent.click(
            await screen.findByRole('button', { name: 'Вигляд гравця: вимк.' })
        );
        expect(s.value.playerView.toggle).toHaveBeenCalledOnce();
    });
});

describe.each([
    ['desktop', true],
    ['phone', false],
])('DM view way back on %s', (_, wide) => {
    beforeEach(() => {
        media.wide = wide;
    });

    it('a labelled DM view tile shows only while the DM is in player view', async () => {
        const s = mount({ playerView: true });

        const tile = await screen.findByRole('button', { name: 'Вигляд ДМ' });

        fireEvent.click(tile);
        expect(s.value.playerView.toggle).toHaveBeenCalledOnce();
    });

    it('no tile for a DM outside player view or for a real player', async () => {
        mount({ isDM: true });
        await screen.findByRole('button', { name: 'Налаштування' });
        expect(screen.queryByRole('button', { name: 'Вигляд ДМ' })).toBeNull();
        cleanup();

        mount({ isDM: false });
        await screen.findByRole('button', { name: 'Налаштування' });
        expect(screen.queryByRole('button', { name: 'Вигляд ДМ' })).toBeNull();
    });
});
