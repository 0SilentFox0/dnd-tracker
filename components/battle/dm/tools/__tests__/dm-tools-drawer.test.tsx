// @vitest-environment happy-dom

import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/components/audio/AudioDock', () => ({
    AudioDock: () => <div data-testid="audio-dock" />,
}));

vi.mock('@/components/soundboard/SoundboardPanel', () => ({
    SoundboardPanel: () => <div data-testid="soundboard" />,
}));

const planMock = vi.hoisted(() => ({
    pending: [] as { id: string }[],
    reopen: vi.fn(),
}));

vi.mock('@/lib/hooks/battles', () => ({
    useBattlePlan: () => ({ pending: planMock.pending }),
    reopenPlanItems: planMock.reopen,
}));

import { DmToolsDrawer } from '../DmToolsDrawer';

import '@/components/systems/registry';
import { useDmParticipantActions } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import {
    getHudVisibility,
    resetHudVisibility,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { HudPartsContext } from '@/lib/hooks/battle-interface';
import type { HudParts } from '@/lib/utils/common/hud-layout/parts';

enableRealIntl();

const dialogs = {
    addParticipant: {
        open: false,
        setOpen: vi.fn(),
        show: vi.fn(),
        defaultReserved: false,
        showReserved: vi.fn(),
    },
};

const onOpenPlan = vi.fn();

function Harness({ onComplete }: { onComplete?: () => void }) {
    const dm = useDmParticipantActions();

    return (
        <DmToolsDrawer
            dm={dm}
            dialogs={dialogs}
            onOpen={{ castSpell: vi.fn(), plan: onOpenPlan }}
            onComplete={onComplete}
        />
    );
}

function setup(opts: Parameters<typeof fakeScene>[0] = { isDM: true }) {
    const scene = fakeScene(opts);

    render(<Harness />, { wrapper: scene.wrapper });

    return scene;
}

const panel = () =>
    document.querySelector('[data-slot="dm-tools-drawer"]') as HTMLElement;

const setMode = (mode: 'simple' | 'advanced') =>
    fireEvent.click(
        screen.getByRole('radio', {
            name: mode === 'simple' ? 'Простий' : 'Розширений',
        })
    );

beforeEach(() => {
    localStorage.clear();
    resetHudVisibility();
    planMock.pending = [];
    onOpenPlan.mockClear();
    planMock.reopen.mockClear();
});

afterEach(cleanup);

describe('DmToolsDrawer', () => {
    it('renders the five tabs and shows the battle one first', () => {
        setup();

        expect(
            screen.getAllByRole('tab').map((el) => el.textContent)
        ).toEqual(['Бій', 'Загін', 'Світ', 'Музика', 'Звуки']);
        expect(
            [...document.querySelectorAll('[data-block]')].map((el) =>
                el.getAttribute('data-block')
            )
        ).toEqual(['battle', 'party', 'atmosphere', 'music', 'soundboard']);
        expect(
            document.querySelector('[data-block="music"]')?.closest('[hidden]')
        ).not.toBeNull();
        expect(
            document.querySelector('[data-block="battle"]')?.closest('[hidden]')
        ).toBeNull();
    });

    it('switching a tab swaps the body and is remembered', () => {
        setup();

        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Загін' }));

        expect(
            document.querySelector('[data-block="party"]')
        ).not.toBeNull();
        expect(
            JSON.parse(localStorage.getItem('dm-tools-layout') ?? '{}')
                .activeTab
        ).toBe('party');
    });

    it('fold hides the panel but keeps every body mounted', () => {
        setup();

        fireEvent.click(
            screen.getByRole('button', { name: 'Сховати: Панель ДМ' })
        );

        expect(getHudVisibility().collapsed.dm).toBe(true);
        expect(document.querySelector('[data-hud-block="dm"]')).toHaveProperty(
            'className',
            expect.stringContaining('hidden')
        );
        expect(document.querySelector('[data-block="music"]')).not.toBeNull();
        expect(screen.queryByRole('toolbar')).toBeNull();
    });

    it('Esc folds the panel only when it comes from inside it', () => {
        setup();

        fireEvent.keyDown(document, { key: 'Escape' });
        fireEvent.keyDown(window, { key: 'Escape' });

        expect(getHudVisibility().collapsed.dm).toBeFalsy();

        fireEvent.keyDown(panel(), { key: 'Escape' });

        expect(getHudVisibility().collapsed.dm).toBe(true);
    });

    it('Esc inside the drawer still reaches window listeners (spell aim cancel)', () => {
        setup();

        const onWindowEsc = vi.fn();

        window.addEventListener('keydown', onWindowEsc);

        fireEvent.keyDown(panel(), { key: 'Escape' });

        window.removeEventListener('keydown', onWindowEsc);
        expect(onWindowEsc).toHaveBeenCalledTimes(1);
    });

    it('simple mode hides reorder, buff and reset; advanced shows them', () => {
        setup();
        setMode('simple');

        expect(screen.queryByRole('button', { name: /^Порядок/ })).toBeNull();
        expect(
            screen.queryByRole('button', { name: /Скинути бій/ })
        ).toBeNull();

        setMode('advanced');

        expect(screen.getByRole('button', { name: /^Порядок/ })).toBeTruthy();
        expect(
            screen.getByRole('button', { name: /Скинути бій/ })
        ).toBeTruthy();
    });

    it('reset needs a second click and cancel backs out', () => {
        const { value } = setup();

        setMode('advanced');
        fireEvent.click(screen.getByRole('button', { name: /Скинути бій/ }));

        expect(value.actions.reset.mutate).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Скасувати' }));

        expect(
            screen.getByRole('button', { name: /Скинути бій/ })
        ).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /Скинути бій/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Підтвердити' }));

        expect(value.actions.reset.mutate).toHaveBeenCalledWith({});
    });

    it('DM rolls initiative after confirmation', async () => {
        const { value, confirm } = setup();

        fireEvent.click(screen.getByText('Кинути ініціативу'));

        await waitFor(() =>
            expect(value.actions.initiativeRoll.mutate).toHaveBeenCalledWith({})
        );
        expect(confirm).toHaveBeenCalled();
    });

    it('declined confirm does not roll; order tile opens the editor', async () => {
        const { value } = setup({ isDM: true, confirmAnswer: false });

        setMode('advanced');
        fireEvent.click(screen.getByText('Кинути ініціативу'));
        await Promise.resolve();

        expect(value.actions.initiativeRoll.mutate).not.toHaveBeenCalled();
    });

    it('plan tile shows the pending count and opens the editor', () => {
        planMock.pending = [{ id: 'a' }, { id: 'b' }];

        setup();

        const tile = screen.getByRole('button', { name: /План бою/ });

        expect(tile.textContent).toContain('2');

        fireEvent.click(tile);

        expect(onOpenPlan).toHaveBeenCalledOnce();
    });

    it('pending tile appears only with pending items and reopens them', () => {
        setup();

        expect(screen.queryByRole('button', { name: /Відкладені/ })).toBeNull();

        cleanup();

        planMock.pending = [{ id: 'a' }];

        const scene = setup();

        fireEvent.click(screen.getByRole('button', { name: /Відкладені/ }));

        expect(planMock.reopen).toHaveBeenCalledWith(scene.battle.id);
    });

    it('renders nothing for a player', () => {
        setup({ isDM: false });

        expect(panel()).toBeNull();
    });
});

describe('DmToolsDrawer content set by the layout', () => {
    function arranged(parts: HudParts) {
        const scene = fakeScene({ isDM: true });

        const tree = (next: HudParts) => (
            <HudPartsContext value={next}>
                <Harness />
            </HudPartsContext>
        );

        const view = render(tree(parts), { wrapper: scene.wrapper });

        return { set: (next: HudParts) => view.rerender(tree(next)) };
    }

    const tabs = () =>
        screen.getAllByRole('tab').map((el) => el.textContent);

    const shownBody = () =>
        [...document.querySelectorAll('[data-block]')]
            .filter((el) => !el.closest('[hidden]'))
            .map((el) => el.getAttribute('data-block'));

    it('draws the tabs in the stored order without the hidden ones', () => {
        arranged({
            dm: { order: ['music', 'battle'], hidden: ['party'] },
        });

        expect(tabs()).toEqual(['Музика', 'Бій', 'Світ', 'Звуки']);
    });

    it('opens the first visible tab in place of a hidden one, keeping every body', () => {
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ activeTab: 'party' })
        );

        const view = arranged({ dm: { hidden: ['party'] } });

        expect(shownBody()).toEqual(['battle']);
        expect(document.querySelector('[data-block="party"]')).not.toBeNull();

        const world = document.querySelector('[data-block="atmosphere"]');

        view.set({ dm: { hidden: ['party', 'battle'] } });

        expect(shownBody()).toEqual(['atmosphere']);
        expect(document.querySelector('[data-block="atmosphere"]')).toBe(world);
    });

    it('reorders the strip alone: no body moves, typed text and focus stay', () => {
        const view = arranged({});

        const bodies = () =>
            [...document.querySelectorAll('[data-block]')].map((el) =>
                el.getAttribute('data-block')
            );

        const before = bodies();

        const field = document.createElement('input');

        document.querySelector('[data-block="battle"]')!.append(field);
        field.value = '12';
        field.focus();

        view.set({ dm: { order: ['soundboard', 'music', 'battle'] } });

        expect(tabs().slice(0, 3)).toEqual(['Звуки', 'Музика', 'Бій']);
        expect(bodies()).toEqual(before);
        expect(document.activeElement).toBe(field);
        expect(field.value).toBe('12');
    });

    it('names the tour anchors of hidden tabs', () => {
        arranged({ dm: { hidden: ['music'] } });

        expect(
            document.querySelector('[data-tour-hidden~="battle.dm-music"]')
        ).not.toBeNull();
    });

    it('keeps the strip with one tab', () => {
        arranged({
            dm: { hidden: ['party', 'atmosphere', 'music', 'soundboard'] },
        });

        expect(tabs()).toEqual(['Бій']);
    });
});
