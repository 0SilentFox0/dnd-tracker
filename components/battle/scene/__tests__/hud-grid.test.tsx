// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('@/components/battle/map/panels/BattleMapPanel', () => ({
    BattleMapPanel: () => <div data-stub="map" />,
}));
vi.mock('@/components/battle/map/bubble/TokenBubble', () => ({
    TokenBubble: () => null,
}));
vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: ({ placement }: { placement: string }) => (
        <div data-stub="audio">{placement}</div>
    ),
}));

import '@/components/systems/registry';
import { DesktopBattleLayout } from '@/components/battle/scene/layout/DesktopBattleLayout';
import { HUD_DEFAULT_BLOCKS } from '@/lib/constants/battle/hud';
import {
    fakeScene,
    type FakeSceneOptions,
} from '@/lib/hooks/battle/__tests__/fake-scene';
import {
    resetHudVisibility,
    toggleHudAll,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { render } from '@/lib/i18n/test/render-uk';
import { resolveHud } from '@/lib/utils/battle/hud-layout';
import type { BattleScene } from '@/types/api';
import type { HudBlocks, UiLayout } from '@/types/battle/interface';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const BOX = { w: 1440, h: 800 };

const map = { cols: 20, rows: 12 } as BattleScene['map'];

const layoutOf = (blocks: HudBlocks): UiLayout => ({
    v: 1,
    battle: { blocks },
});

function mount(layout: UiLayout | null, opts: FakeSceneOptions = {}) {
    const scene = fakeScene({ map, ...opts });

    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, enabled: false } },
    });

    const put = (next: UiLayout | null) =>
        client.setQueryData(uiLayoutKeys.view('c1'), {
            version: 1,
            layout: next,
        });

    put(layout);

    const Scene = scene.wrapper;

    const view = render(<DesktopBattleLayout onComplete={vi.fn()} />, {
        wrapper: ({ children }: { children: ReactNode }) => (
            <Scene>
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            </Scene>
        ),
    });

    const slot = (id: string) =>
        view.container.querySelector<HTMLElement>(`[data-hud-slot="${id}"]`);

    const root = () => view.container.querySelector<HTMLElement>('.scene-full');

    return {
        ...view,
        slot,
        root,
        update: (next: UiLayout | null) =>
            act(async () => {
                put(next);
                await new Promise((done) => setTimeout(done, 0));
            }),
    };
}

describe('the battle screen with a layout', () => {
    beforeEach(() => {
        vi.spyOn(
            HTMLElement.prototype,
            'getBoundingClientRect'
        ).mockReturnValue({
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            width: BOX.w,
            height: BOX.h,
            right: BOX.w,
            bottom: BOX.h,
        } as DOMRect);
    });

    afterEach(() => {
        cleanup();
        resetHudVisibility();
        vi.restoreAllMocks();
    });

    it('a layout with only the order of actions keeps the screen as it is', () => {
        const none = mount(null, { isDM: true }).container.innerHTML;

        cleanup();

        const actionsOnly = mount(
            { v: 1, battle: { actions: ['magic'] } },
            { isDM: true }
        ).container.innerHTML;

        expect(actionsOnly).toBe(none);
    });

    it.each([
        ['dm', { isDM: true }],
        ['player', {}],
    ] as const)('gives every block of the %s its own slot', (viewer, opts) => {
        const { slot } = mount(layoutOf(HUD_DEFAULT_BLOCKS), opts);

        const hud = resolveHud(HUD_DEFAULT_BLOCKS, viewer, BOX);

        for (const [id, at] of Object.entries(hud?.placed ?? {})) {
            const el = slot(id);

            expect(el, id).not.toBeNull();
            expect(el?.style.left).toBe(`${at.px.x}px`);
            expect(el?.style.width).toBe(`${at.px.w}px`);
        }

        expect(slot(viewer === 'dm' ? 'audio' : 'palette')).toBeNull();
    });

    it('a new zone moves the slot without replacing its node', async () => {
        const view = mount(layoutOf(HUD_DEFAULT_BLOCKS));

        const before = view.slot('hero');

        const left = before?.style.left;

        await view.update(
            layoutOf({
                ...HUD_DEFAULT_BLOCKS,
                hero: { z: 'bc', w: 9, h: 4 },
                dock: { z: 'br', w: 8, h: 3 },
            })
        );

        expect(view.slot('hero')).toBe(before);
        expect(view.slot('hero')?.style.left).not.toBe(left);
    });

    it('the first layout does not reset the open actions of the turn', async () => {
        const view = mount(null, { isMyTurn: true });

        fireEvent.click(screen.getByRole('button', { name: 'Дія' }));

        expect(screen.getByRole('button', { name: /Атака/ })).toBeTruthy();

        await view.update(layoutOf(HUD_DEFAULT_BLOCKS));

        expect(view.slot('dock')).not.toBeNull();
        expect(screen.getByRole('button', { name: /Атака/ })).toBeTruthy();
    });

    it.each([
        ['columns', { map: null }],
    ] as const)('%s keeps the screen without a layout', (_name, opts) => {
        const view = mount(layoutOf(HUD_DEFAULT_BLOCKS), opts);

        expect(view.container.querySelector('[data-hud-grid]')).toBeNull();
    });

    it('H hides every block, keeps the turn block laid out and leaves the eye', () => {
        const view = mount(layoutOf(HUD_DEFAULT_BLOCKS));

        act(() => toggleHudAll());

        expect(view.slot('topbar')?.hidden).toBe(true);
        expect(view.slot('menu')?.hidden).toBe(true);
        expect(view.slot('hero')?.hidden).toBe(true);
        expect(view.slot('dock')?.hidden).toBe(false);
        expect(view.slot('dock')?.className).toContain('invisible');
        expect(view.container.querySelector('[data-hud-check]')).not.toBeNull();
        expect(screen.getByRole('button', { name: /H/ })).toBeTruthy();
    });

    it('the side sheet stops above the turn block only when it is on the right', async () => {
        const view = mount(layoutOf(HUD_DEFAULT_BLOCKS));

        const bottom = () =>
            view.root()?.style.getPropertyValue('--hud-sheet-bottom');

        expect(bottom()).not.toBe('');

        await view.update(
            layoutOf({
                ...HUD_DEFAULT_BLOCKS,
                hero: null,
                dock: { z: 'bl', w: 9, h: 3 },
            })
        );

        expect(bottom()).toBe('');
    });

    it('the side sheet keeps its foot clear of the folded roll that lies over it', async () => {
        const view = mount(layoutOf(HUD_DEFAULT_BLOCKS));

        const clear = () =>
            view.root()?.style.getPropertyValue('--hud-sheet-clear');

        expect(parseFloat(clear() ?? '')).toBeGreaterThan(100);

        // here the roll folds to the left of the turn block, away from the sheet
        await view.update(
            layoutOf({ ...HUD_DEFAULT_BLOCKS, dock: { z: 'br', w: 9, h: 3 } })
        );

        expect(clear()).toBe('');
    });

    describe('copies', () => {
        const party = { z: 'li', w: 5, h: 8 } as const;

        const copy = { z: 'ri', w: 5, h: 8 } as const;

        const base: HudBlocks = {
            ...HUD_DEFAULT_BLOCKS,
            dm: null,
            palette: null,
            call: null,
            audio: null,
        };

        const fold = (slot: HTMLElement | null) =>
            slot?.querySelector<HTMLButtonElement>(
                '[data-hud-block] > button[aria-expanded]'
            );

        it('keeps a DM copy off the player screen', () => {
            const { slot } = mount(
                layoutOf({
                    ...base,
                    party,
                    'party~2': { ...copy, see: 'dm' },
                })
            );

            expect(slot('party')).not.toBeNull();
            expect(slot('party~2')).toBeNull();
        });

        it('draws the copy while the original is off', () => {
            const { slot } = mount(
                layoutOf({ ...base, party: null, 'party~2': copy })
            );

            expect(slot('party')).toBeNull();
            expect(slot('party~2')).not.toBeNull();
        });

        it('folds the copy alone', () => {
            const { slot } = mount(
                layoutOf({ ...base, party, 'party~2': copy })
            );

            fireEvent.click(fold(slot('party~2')) as HTMLButtonElement);

            expect(fold(slot('party~2'))?.getAttribute('aria-expanded')).toBe(
                'false'
            );
            expect(fold(slot('party'))?.getAttribute('aria-expanded')).toBe(
                'true'
            );
        });

        it('neither reorders through the initiative copy nor doubles the tour anchor', () => {
            const { slot, container } = mount(
                layoutOf({
                    ...base,
                    'initiative~2': { z: 'l2', w: 2, h: 8 },
                }),
                { isDM: true }
            );

            const chips = slot('initiative~2')?.querySelectorAll(
                '[data-initiative-chip]'
            );

            expect(chips?.length).toBeGreaterThan(0);
            chips?.forEach((chip) =>
                expect(chip.className).not.toContain('cursor-grab')
            );
            expect(
                container.querySelectorAll('[data-tour="battle.initiative"]')
            ).toHaveLength(1);
        });
    });
});
