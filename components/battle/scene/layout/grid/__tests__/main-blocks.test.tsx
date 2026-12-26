// @vitest-environment happy-dom
import type { ComponentType, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const call = vi.hoisted(() => ({ status: 'joined' }));

vi.mock('next/dynamic', async () => {
    const { lazy, Suspense } = await import('react');

    return {
        default: (load: () => Promise<ComponentType>) => {
            const Lazy = lazy(async () => ({ default: await load() }));

            return (props: object) => (
                <Suspense fallback={null}>
                    <Lazy {...props} />
                </Suspense>
            );
        },
    };
});
vi.mock('@/components/battle/map/panels/BattleMapPanel', () => ({
    BattleMapPanel: () => null,
}));
vi.mock('@/components/battle/map/bubble/TokenBubble', () => ({
    TokenBubble: () => null,
}));
vi.mock('@/components/battle/overlays/ActionResultCard', () => ({
    ActionResultCard: () => null,
}));
vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: ({ placement }: { placement: string }) => (
        <div data-stub="audio">{placement}</div>
    ),
}));
vi.mock('@/lib/hooks/call', async (orig) => ({
    ...(await orig<object>()),
    useCall: () => ({ status: call.status, availability: null }),
    useCallSession: () => ({ campaignId: 'c1', isDM: false }),
    useCallPresence: () => ({ participants: 2, speaking: false }),
    useCallDockSlot: (variant: string) => (el: HTMLElement | null) => {
        el?.setAttribute('data-room', variant);
    },
}));

import '@/components/systems/registry';
import { BattleCallBlock } from '@/components/battle/scene/layout/BattleCallBlock';
import { DesktopBattleLayout } from '@/components/battle/scene/layout/DesktopBattleLayout';
import {
    HudSlotContext,
    type HudSlotValue,
} from '@/components/battle/scene/layout/grid/hud-slot-context';
import { ActionDock } from '@/components/battle/turn/dock/ActionDock';
import { HUD_DEFAULT_BLOCKS } from '@/lib/constants/battle/hud';
import {
    fakeScene,
    type FakeSceneOptions,
} from '@/lib/hooks/battle/__tests__/fake-scene';
import { resetHudVisibility } from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { render } from '@/lib/i18n/test/render-uk';
import type { BattleScene } from '@/types/api';
import type { HudBlocks } from '@/types/battle/interface';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const map = { cols: 20, rows: 12 } as BattleScene['map'];

const tick = () => new Promise((done) => setTimeout(done, 0));

function mount(
    blocks: HudBlocks,
    opts: FakeSceneOptions = {},
    onComplete: () => void = vi.fn()
) {
    const scene = fakeScene({ map, ...opts });

    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, enabled: false } },
    });

    const put = (next: HudBlocks) =>
        client.setQueryData(uiLayoutKeys.view('c1'), {
            version: 1,
            layout: { v: 1, battle: { blocks: next } },
        });

    put(blocks);

    const Scene = scene.wrapper;

    const view = render(<DesktopBattleLayout onComplete={onComplete} />, {
        wrapper: ({ children }: { children: ReactNode }) => (
            <Scene>
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            </Scene>
        ),
    });

    const all = (selector: string) =>
        view.container.querySelectorAll(selector);

    return {
        ...view,
        scene,
        all,
        update: async (next: HudBlocks) => {
            put(next);
            await tick();
        },
    };
}

describe('the main blocks in the grid', () => {
    beforeEach(() => {
        vi.spyOn(
            HTMLElement.prototype,
            'getBoundingClientRect'
        ).mockReturnValue({
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            width: 1440,
            height: 800,
            right: 1440,
            bottom: 800,
        } as DOMRect);
    });

    afterEach(() => {
        cleanup();
        resetHudVisibility();
        vi.restoreAllMocks();
    });

    it('draws the timer exactly once, in its own block when it has one', async () => {
        const timed = () => {
            const view = mount(
                { ...HUD_DEFAULT_BLOCKS, timer: { z: 't2', w: 5, h: 1 } },
                {}
            );

            return view;
        };

        const view = timed();

        const battle = view.scene.battle as {
            turnTimerSeconds?: number;
            turnStartedAt?: string;
        };

        battle.turnTimerSeconds = 90;
        battle.turnStartedAt = new Date().toISOString();

        await view.update({
            ...HUD_DEFAULT_BLOCKS,
            timer: { z: 't2', w: 6, h: 1 },
        });

        await waitFor(() =>
            expect(view.all('[role="progressbar"]').length).toBeGreaterThan(0)
        );

        expect(view.all('[aria-label="Таймер ходу"]')).toHaveLength(1);
        expect(
            view.all('[data-hud-slot="timer"] [aria-label="Таймер ходу"]')
        ).toHaveLength(1);
    });

    it('a narrow turn block still ends the turn', () => {
        const status = {
            actionUsed: false,
            bonusAvailable: true,
            reactionAvailable: null,
            exhausted: false,
        };

        const box: HudSlotValue = {
            side: 'bottom',
            flow: 'row',
            px: { w: 306, h: 100 },
        };

        const scene = fakeScene();

        render(
            <HudSlotContext value={box}>
                <ActionDock
                    status={status}
                    economy={{ bonusAction: true, reaction: true }}
                    turn={{ phase: 'acting' }}
                    on={{ actions: vi.fn(), end: vi.fn() }}
                />
            </HudSlotContext>,
            { wrapper: scene.wrapper }
        );

        expect(
            screen.getByRole('button', { name: 'Кінець ходу' })
        ).toBeTruthy();

        const dock = document.querySelector('.hud-dock');

        expect(dock?.getAttribute('data-height')).toBe('low');
        expect(dock?.hasAttribute('data-compact')).toBe(true);
    });

    it('keeps the fold handle of the turn block inside its own box', () => {
        const view = mount(HUD_DEFAULT_BLOCKS);

        const handle = view.container.querySelector(
            '[data-hud-block="dock"] > button'
        );

        expect(handle?.classList.contains('static')).toBe(true);
        expect(handle?.classList.contains('absolute')).toBe(false);
    });

    it('a switched-off DM panel opens from the menu and can end the battle', async () => {
        const onComplete = vi.fn();

        const view = mount(
            { ...HUD_DEFAULT_BLOCKS, dm: null },
            { isDM: true },
            onComplete
        );

        // the panel is a lazy chunk
        await waitFor(
            () =>
                expect(view.all('[data-slot="dm-tools-drawer"]')).toHaveLength(
                    1
                ),
            { timeout: 10_000 }
        );

        const panel = view.container.querySelector<HTMLElement>(
            '[data-hud-slot="dm"]'
        );

        expect(panel?.hidden).toBe(true);

        fireEvent.click(
            screen.getByRole('button', { name: 'Інструменти ДМ' })
        );

        expect(panel?.hidden).toBe(false);

        const close = within(panel as HTMLElement).getByRole('button', {
            name: 'Закрити панель',
        });

        // the round fold handle cannot hold a label
        expect(close.classList.contains('hud-fold')).toBe(false);

        fireEvent.click(
            screen.getByRole('button', { name: /^Завершити(?! хід)/ })
        );

        expect(onComplete).toHaveBeenCalled();
    });

    it('the call is a button in a small block and the room in a large one', () => {
        const at = (w: number, h: number) => {
            const scene = fakeScene();

            return render(
                <HudSlotContext
                    value={{ side: 'left', flow: 'row', px: { w, h } }}
                >
                    <BattleCallBlock />
                </HudSlotContext>,
                { wrapper: scene.wrapper }
            ).container;
        };

        expect(at(90, 90).querySelector('[data-hud-call]')).toBeNull();

        cleanup();

        expect(
            at(400, 300).querySelector('[data-hud-call] [data-room="battle"]')
        ).not.toBeNull();
    });

    it('the player keeps the same audio node when the block moves', async () => {
        const view = mount(HUD_DEFAULT_BLOCKS);

        const before = view.container.querySelector('[data-stub="audio"]');

        await view.update({
            ...HUD_DEFAULT_BLOCKS,
            audio: { z: 'l1', w: 4, h: 3 },
        });

        expect(view.container.querySelector('[data-stub="audio"]')).toBe(before);
    });

    it('music switched off stays on standby', () => {
        const view = mount({ ...HUD_DEFAULT_BLOCKS, audio: null });

        expect(
            view.container.querySelector('[data-stub="audio"]')?.textContent
        ).toBe('standby');
    });

    it('a placed log folds with L instead of opening the sheet', () => {
        const view = mount({
            ...HUD_DEFAULT_BLOCKS,
            log: { z: 'ri', w: 6, h: 6 },
        });

        fireEvent.keyDown(window, { code: 'KeyL' });

        expect(view.scene.openLog).not.toHaveBeenCalled();
        expect(
            view.all('[data-hud-slot="log"] [aria-expanded="false"]')
        ).toHaveLength(1);
    });

    it('a player gets none of the DM blocks', () => {
        const view = mount(HUD_DEFAULT_BLOCKS, { playerView: true });

        expect(view.all('[data-hud-slot="dm"]')).toHaveLength(0);
        expect(view.all('[data-hud-slot="palette"]')).toHaveLength(0);
        expect(view.all('[data-tour^="battle.dm"]')).toHaveLength(0);
        expect(view.all('[data-tour="battle.next-turn"]')).toHaveLength(0);
    });
});
