/**
 * @vitest-environment happy-dom
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ compact: false }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/common/device/useIsMobile', async (original) => ({
    ...(await original<object>()),
    useIsCompact: () => m.compact,
}));

import { InterfaceEditor } from '../InterfaceEditor';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import {
    HUD_BLOCKS,
    HUD_DEFAULT_BLOCKS,
    HUD_PARTS,
} from '@/lib/constants/battle/hud';
import {
    resetHudVisibility,
    toggleHudBlock,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import en from '@/messages/en/battleInterface.json';
import type { UiLayout } from '@/types/battle/interface';

const fetched = vi.fn();

function renderEditor(layout: UiLayout | null = null) {
    const client = new QueryClient();

    client.setQueryData(uiLayoutKeys.view('c1'), { version: 0, layout });
    client.setQueryData(battleMapKeys.list('c1'), []);

    return render(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <InterfaceEditor campaignId="c1" rules={DEFAULT_RULES} />
            </ConfirmProvider>
        </QueryClientProvider>
    );
}

const click = (name: RegExp, role = 'button') =>
    fireEvent.click(screen.getByRole(role, { name }));

const row = (id: string) =>
    within(screen.getByTestId(`row-${id}`)).getAllByRole('button');

/** Picks a block in the list: the stage has a button of the same name */
const pick = (id: string) => fireEvent.click(row(id)[0]);

const eye = (id: string) => row(id)[1] as HTMLButtonElement;

const openTab = (
    tab: 'general' | 'style' | 'contentTab' | 'audienceTab'
) =>
    click(new RegExp(`editor\\.${tab}$`), 'radio');

const zoneMap = () =>
    screen.getByRole('group', { name: /editor\.zoneMap/ });

const zoneButton = (name: RegExp) =>
    within(zoneMap()).getByRole('button', { name });

const field = (side: 'width' | 'height') =>
    screen.getByRole<HTMLInputElement>('textbox', {
        name: new RegExp(`editor\\.${side}`),
    });

beforeEach(() => {
    m.compact = false;
    vi.stubGlobal('fetch', fetched);
});

afterEach(() => {
    cleanup();
    fetched.mockClear();
    resetHudVisibility();
});

describe('InterfaceEditor', () => {
    it('picks a zone and a size from the keyboard', () => {
        renderEditor();

        pick('palette');
        fireEvent.click(zoneButton(/zones\.b2/));

        expect(zoneButton(/zones\.b2/).getAttribute('aria-pressed')).toBe(
            'true'
        );

        const width = field('width');

        const before = width.value;

        fireEvent.change(width, { target: { value: '2000' } });
        fireEvent.keyDown(width, { key: 'Enter' });

        expect(Number(field('width').value)).toBeGreaterThan(Number(before));
    });

    it('keeps the number when the field is left empty or wrong', () => {
        renderEditor();
        pick('palette');

        const before = field('height').value;

        for (const value of ['', 'abc']) {
            fireEvent.change(field('height'), { target: { value } });
            fireEvent.blur(field('height'));

            expect(field('height').value).toBe(before);
        }
    });

    it('does not let a block into a taken zone', () => {
        renderEditor();

        pick('dock');

        const taken = zoneButton(/zones\.bl\. .*busy/);

        expect(taken.getAttribute('aria-disabled')).toBe('true');

        fireEvent.click(taken);

        expect(screen.getByTestId('said').textContent).toContain('busy');
        expect(
            within(zoneMap()).getAllByRole('button')
        ).toHaveLength(HUD_BLOCKS.dock.zones.length);
    });

    it('keeps the action order on its own tab of the turn block', () => {
        renderEditor();

        const order = () =>
            screen.queryByRole('region', { name: /editor\.actionOrder/ });

        pick('dock');
        expect(order()).toBeNull();

        openTab('contentTab');
        expect(order()).toBeTruthy();

        pick('hero');
        expect(order()).toBeNull();
    });

    it('asks for a block when none is selected and clears the selection', () => {
        renderEditor();

        expect(screen.getByText(/editor\.noSelection/)).toBeTruthy();
        expect(screen.getByText(/editor\.mapVisible/)).toBeTruthy();

        pick('palette');
        expect(screen.queryByText(/editor\.noSelection/)).toBeNull();

        click(/editor\.close/);
        expect(screen.getByText(/editor\.noSelection/)).toBeTruthy();
    });

    it('switches a block off and on with the eye', () => {
        renderEditor();

        fireEvent.click(eye('palette'));
        expect(screen.queryByTestId('stage-palette')).toBeNull();

        pick('palette');
        expect(screen.queryByRole('textbox', { name: /editor\.width/ })).toBeNull();

        fireEvent.click(eye('palette'));
        expect(screen.getByTestId('stage-palette')).toBeTruthy();
    });

    it('offers only the blocks that are off under the plus', () => {
        renderEditor();

        fireEvent.pointerDown(
            screen.getByRole('button', { name: /editor\.add/ }),
            { button: 0, ctrlKey: false }
        );

        const items = screen
            .getAllByRole('menuitem')
            .map((item) => item.textContent);

        expect(items.some((text) => text?.includes('blocks.timer'))).toBe(true);
        expect(items.some((text) => text?.includes('blocks.palette'))).toBe(
            false
        );
    });

    it('shows the player neither the DM panel nor the map tools', () => {
        renderEditor();

        expect(screen.getByTestId('stage-dm')).toBeTruthy();

        click(/editor\.playerEyes/, 'switch');

        expect(screen.queryByTestId('stage-dm')).toBeNull();
        expect(screen.queryByTestId('stage-palette')).toBeNull();
        expect(screen.queryByTestId('row-dm')).toBeNull();
        expect(screen.getByTestId('stage-audio')).toBeTruthy();
    });

    it('does not let the eye of a required block be closed', () => {
        renderEditor();

        for (const [id, spec] of Object.entries(HUD_BLOCKS)) {
            if (!screen.queryByTestId(`row-${id}`)) continue;

            expect(eye(id).getAttribute('aria-disabled') === 'true').toBe(
                !!spec.required
            );

            if (!spec.required) continue;

            fireEvent.click(eye(id));
            expect(screen.getByTestId('said').textContent).toContain(
                'editor.refuse.required'
            );
        }
    });

    it('previews the blocks with real content and sends nothing', () => {
        renderEditor();

        const preview = (id: string) =>
            screen.getByTestId(`stage-${id}`).querySelector('[data-preview]');

        expect(preview('topbar')?.textContent).toContain('battle.topBar.round');
        expect(preview('initiative')?.textContent).toContain('Knight');
        expect(preview('dock')?.textContent).toContain('battle.dock.endTurn');
        expect(preview('dm')?.textContent).toContain('battleDm.heads.battle');
        expect(preview('palette')?.querySelector('.hud-tool-col')).toBeTruthy();
        expect(preview('call')?.textContent).toContain('preview.call');
        expect(preview('hero')?.textContent).toContain('preview.spells.bolt');

        click(/presets\.video/, 'radio');
        expect(preview('party')?.textContent).toContain('Knight');

        click(/presets\.standard/, 'radio');

        for (const id of ['timer', 'log']) fireEvent.click(eye(id));

        expect(preview('timer')?.textContent).toContain('90');
        expect(preview('log')?.textContent).toContain('battle.log');
        click(/editor\.playerEyes/, 'switch');

        expect(fetched).not.toHaveBeenCalled();
    });

    it('draws the turn block in full until the grid is switched on', () => {
        renderEditor();

        const dock = () =>
            screen
                .getByTestId('stage-dock')
                .querySelector('.hud-dock') as Element;

        expect(dock().hasAttribute('data-tight')).toBe(false);
        expect(document.querySelectorAll('#actCore')).toHaveLength(1);

        fireEvent.click(eye('palette'));

        // the default width is enough for the cell labels
        expect(dock().hasAttribute('data-tight')).toBe(false);

        pick('dock');
        // under 660 px the labels go, under 440 the plate folds instead
        fireEvent.change(field('width'), { target: { value: '500' } });
        fireEvent.keyDown(field('width'), { key: 'Enter' });

        expect(dock().hasAttribute('data-tight')).toBe(true);
    });

    it('previews every map tool group the content list has', () => {
        renderEditor();

        expect(
            screen
                .getByTestId('stage-palette')
                .querySelectorAll('.hud-tool-col > :not(.hud-tool-handle)')
        ).toHaveLength(HUD_PARTS.palette.ids.length);
    });

    it('previews the menu as the tiles of the battle', () => {
        renderEditor();

        const menu = () =>
            screen.getByTestId('stage-menu');

        const has = (label: string) =>
            menu().querySelector(`[aria-label*="${label}"]`);

        expect(has('battle.drawers.settings')).not.toBeNull();
        expect(has('battle.drawers.log')).not.toBeNull();
        expect(has('battleDm.drawer.reopen')).not.toBeNull();

        click(/editor\.playerEyes/, 'switch');

        expect(has('battle.drawers.settings')).not.toBeNull();
        expect(has('battleDm.drawer.reopen')).toBeNull();
    });

    it('adds the panels tile beside the menu once the grid is on', () => {
        renderEditor();

        const tile = () =>
            screen.getByTestId('stage-menu').querySelector('[data-hud-panels]');

        expect(tile()).toBeNull();

        fireEvent.click(eye('palette'));

        expect(tile()).not.toBeNull();
        expect(
            screen
                .getByTestId('stage-menu')
                .querySelector<HTMLElement>('[data-hud-slot]')?.style
                .flexDirection
        ).toBe('row');
    });

    it('sets margins inside the cells and keeps the typed width', () => {
        renderEditor();
        pick('palette');

        const width = () => Number(field('width').value);

        const before = width();

        const margins = screen.getByRole('textbox', {
            name: /editor\.margins/,
        });

        fireEvent.change(margins, { target: { value: '20' } });
        fireEvent.blur(margins);

        expect(before - width()).toBe(40);

        const narrowed = width();

        fireEvent.change(field('width'), {
            target: { value: String(narrowed) },
        });
        fireEvent.blur(field('width'));

        expect(width()).toBe(narrowed);
    });

    it('offers no frame to a block that paints its own', () => {
        renderEditor();
        pick('dock');
        openTab('style');

        expect(screen.getByRole('radio', { name: /frames\.thin/ })).toBeDisabled();
        expect(screen.getByRole('slider', { name: /editor\.bg/ })).toBeDisabled();
        expect(screen.getByText(/editor\.ownPaint/)).toBeTruthy();
    });

    it('folds the layer list under the screen row', () => {
        renderEditor();

        const root = screen.getByRole('button', { name: /editor\.root\.battle/ });

        expect(root.getAttribute('aria-expanded')).toBe('true');

        fireEvent.click(root);

        expect(root.getAttribute('aria-expanded')).toBe('false');
        expect(screen.queryByRole('button', { name: /editor\.show/ })).toBeNull();
    });

    it('previews the blocks folded as the viewer keeps them', () => {
        toggleHudBlock('initiative');
        toggleHudBlock('dock');
        renderEditor();

        const preview = (id: string) =>
            screen.getByTestId(`stage-${id}`).querySelector('[data-preview]');

        expect(preview('initiative')?.textContent).not.toContain('Knight');
        expect(
            preview('dock')?.querySelector('.hud-dock[data-compact]')
        ).not.toBeNull();
    });

    it('takes the timer off the hero when the timer has a block', () => {
        renderEditor();

        const bars = (id: string) =>
            screen
                .getByTestId(`stage-${id}`)
                .querySelectorAll('[role="progressbar"]').length;

        expect(bars('hero')).toBe(1);

        fireEvent.click(eye('timer'));

        expect(bars('hero')).toBe(0);
        expect(bars('timer')).toBe(1);
    });

    it('offers only the action order on a small screen', () => {
        m.compact = true;
        renderEditor();

        expect(screen.queryByTestId('hud-stage')).toBeNull();
        expect(
            screen.getByRole('region', { name: /editor\.actionOrder/ })
        ).toBeTruthy();
    });

    it('shows the whole top bar', () => {
        renderEditor();

        for (const name of [/tabs\.battle/, /tabs\.world/])
            expect(screen.getByRole('link', { name })).toBeTruthy();

        expect(
            screen.getByRole('radio', { name: /presets\.standard/ })
        ).toBeTruthy();
        expect(screen.queryByRole('radio', { name: /viewer/ })).toBeNull();

        for (const group of ['mode', 'view', 'canvas', 'resolution'])
            expect(
                screen.getByRole('group', {
                    name: new RegExp(`groups\\.${group}`),
                })
            ).toBeTruthy();

        expect(
            screen.getByRole('combobox', { name: /editor\.screen/ })
        ).toBeTruthy();
        expect(
            screen.getByRole('button', { name: /editor\.save/ })
        ).toBeTruthy();
    });

    it('hides the panels, handles and zones in preview', () => {
        renderEditor();

        pick('palette');
        click(/editor\.preview/);

        expect(screen.queryByTestId('row-palette')).toBeNull();
        expect(screen.queryByTestId('handle-n')).toBeNull();
        expect(screen.queryByRole('button', { name: /zones\./ })).toBeNull();
        expect(screen.getByTestId('stage-palette')).toBeTruthy();

        click(/editor\.exitPreview/);

        expect(screen.getByTestId('row-palette')).toBeTruthy();
    });

    it('looks through the eyes of a player without leaving the editor', () => {
        renderEditor();

        click(/editor\.playerEyes/, 'switch');

        expect(screen.queryByTestId('stage-dm')).toBeNull();
        expect(screen.getByTestId('row-audio')).toBeTruthy();

        click(/editor\.playerEyes/, 'switch');

        expect(screen.getByTestId('stage-dm')).toBeTruthy();
        expect(screen.getByTestId('row-dm')).toBeTruthy();
    });

    const activeHandles = () =>
        ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].filter((name) =>
            screen.getByTestId(`handle-${name}`).hasAttribute('data-active')
        );

    it('moves only the edges away from the anchor', () => {
        renderEditor();

        pick('hero');
        expect(activeHandles()).toEqual(['n', 'ne', 'e']);

        pick('initiative');
        expect(activeHandles()).toEqual(['e', 'se', 's', 'sw', 'w']);
    });

    it('grows a centred block both ways by its left handle', () => {
        renderEditor();
        pick('initiative');

        const width = () => Number(field('width').value);

        const before = width();

        const handle = screen.getByTestId('handle-w');

        fireEvent.pointerDown(handle, { pointerId: 1, clientX: 500 });
        fireEvent.pointerUp(handle, { pointerId: 1, clientX: 440 });

        // two cells of a 1920 px screen
        expect(width() - before).toBeGreaterThan(100);
    });

    it('labels the selection with the pixels of its slot', () => {
        renderEditor();
        pick('palette');

        expect(screen.getByTestId('selection-size').textContent).toBe(
            `${field('width').value} × ${field('height').value}`
        );
    });

    it('shows the drop zones only while a block is dragged', () => {
        renderEditor();
        pick('palette');

        const block = within(screen.getByTestId('stage-palette')).getByRole(
            'button',
            { name: /blocks\.palette/ }
        );

        expect(screen.queryByTestId('drop-b2')).toBeNull();

        fireEvent.pointerDown(block, { pointerId: 1, clientX: 0 });
        fireEvent.pointerMove(block, { pointerId: 1, clientX: 40 });
        expect(screen.getByTestId('drop-b2')).toBeTruthy();

        fireEvent.pointerCancel(block, { pointerId: 1, clientX: 40 });
        expect(screen.queryByTestId('drop-b2')).toBeNull();
    });

    it('tips about the grid in the footer while the layout is standard', () => {
        renderEditor();

        const note = () => screen.queryByText(/editor\.gridNote/);

        expect(note()?.closest('footer')).toBeTruthy();

        click(/presets\.video/, 'radio');

        expect(note()).toBeNull();
    });

    it('marks the free and swap zones with an icon, not the busy ones', () => {
        renderEditor();
        pick('palette');

        const block = within(screen.getByTestId('stage-palette')).getByRole(
            'button',
            { name: /blocks\.palette/ }
        );

        fireEvent.pointerDown(block, { pointerId: 1, clientX: 0 });
        fireEvent.pointerMove(block, { pointerId: 1, clientX: 40 });

        expect(screen.getByTestId('drop-b2').querySelector('svg')).not.toBeNull();
        // the DM panel stands there and has nowhere to swap to
        expect(screen.getByTestId('drop-r1').querySelector('svg')).toBeNull();

        fireEvent.pointerCancel(block, { pointerId: 1, clientX: 40 });
    });

    const said = () => screen.getByTestId('said').textContent;

    const key = (init: KeyboardEventInit, target: Element = document.body) =>
        act(() => void fireEvent.keyDown(target, init));

    const stageButton = (id: string) =>
        within(screen.getByTestId(`stage-${id}`)).getByRole('button', {
            name: new RegExp(`blocks\\.${id}`),
        });

    /** happy-dom lays nothing out, so window px are screen px */
    const dragTo = (id: string, x: number, y: number) => {
        const block = stageButton(id);

        fireEvent.pointerDown(block, { pointerId: 1 });
        fireEvent.pointerMove(block, { pointerId: 1, clientX: x, clientY: y });

        return () =>
            fireEvent.pointerUp(block, {
                pointerId: 1,
                clientX: x,
                clientY: y,
            });
    };

    it('shows a copy and the footprint while a block is dragged', () => {
        renderEditor();

        // the right edge, below the DM panel's top
        const drop = dragTo('palette', 20, 700);

        expect(screen.getByTestId('drag-ghost')).toBeTruthy();

        drop();

        expect(screen.queryByTestId('drag-ghost')).toBeNull();
    });

    it('leaves a block dropped far from every zone and says why', () => {
        renderEditor();
        pick('initiative');

        const before = stageButton('initiative').parentElement?.style.cssText;

        dragTo('initiative', 900, 600)();

        expect(stageButton('initiative').parentElement?.style.cssText).toBe(
            before
        );
        expect(said()).toContain('editor.refuse.zone');
    });

    it('cancels a drag with Escape and keeps the selection', () => {
        renderEditor();
        dragTo('palette', 300, 300);

        key({ key: 'Escape' });

        expect(screen.queryByTestId('drag-ghost')).toBeNull();
        expect(screen.getByTestId('selection-size')).toBeTruthy();
    });

    it('does not move a block by a handle on an anchored edge', () => {
        renderEditor();
        pick('initiative');

        const size = screen.getByTestId('selection-size').textContent;

        const handle = screen.getByTestId('handle-n');

        fireEvent.pointerDown(handle, { pointerId: 1 });
        fireEvent.pointerUp(handle, { pointerId: 1, clientY: 200 });
        fireEvent.click(handle);

        expect(screen.getByTestId('selection-size').textContent).toBe(size);
    });

    it('deselects by Escape and by a click on the empty stage', () => {
        renderEditor();
        pick('palette');
        key({ key: 'Escape' });

        expect(screen.queryByTestId('selection-size')).toBeNull();

        pick('palette');
        fireEvent.click(screen.getByTestId('hud-stage'));

        expect(screen.queryByTestId('selection-size')).toBeNull();
    });

    it('undoes and redoes by the keyboard, but not from a field', () => {
        renderEditor();
        pick('palette');

        const width = () => field('width').value;

        const before = width();

        key({ key: 'ArrowRight', code: 'ArrowRight', shiftKey: true });

        const after = width();

        expect(after).not.toBe(before);

        key({ code: 'KeyZ', ctrlKey: true }, field('width'));
        expect(width()).toBe(after);

        key({ code: 'KeyZ', ctrlKey: true });
        expect(width()).toBe(before);

        key({ code: 'KeyZ', metaKey: true, shiftKey: true });
        expect(width()).toBe(after);

        key({ code: 'KeyZ', ctrlKey: true });
        key({ code: 'KeyY', ctrlKey: true });
        expect(width()).toBe(after);
    });

    it('hides a block by Delete and says why a required one stays', () => {
        renderEditor();
        pick('palette');
        key({ key: 'Delete' });

        expect(eye('palette').getAttribute('aria-pressed')).toBe('false');

        const [required] = Object.entries(HUD_BLOCKS).find(
            ([, spec]) => spec.required
        ) as [string, unknown];

        pick(required);
        key({ key: 'Backspace' });

        expect(said()).toContain('editor.refuse.required');
    });

    it('says under the field why a typed width was not taken', () => {
        renderEditor();
        pick('palette');

        fireEvent.change(field('width'), { target: { value: '5000' } });
        fireEvent.blur(field('width'));

        expect(screen.getByTestId('refusal').textContent).toMatch(
            /editor\.refuse\.(max|busy)/
        );
    });

    it('shows the zoom and fits back by a press on it', () => {
        renderEditor();

        const caption = () =>
            screen.getByRole('group', { name: /groups\.canvas/ }).textContent;

        click(/editor\.zoomIn/);
        expect(caption()).toContain('125%');

        click(/editor\.fit/);
        expect(caption()).toContain('100%');
    });

    it('toggles the grid and the guides by pressed buttons', () => {
        renderEditor();

        for (const name of [/editor\.grid$/, /editor\.guides$/]) {
            const button = screen.getByRole('button', { name });

            expect(button.getAttribute('aria-pressed')).toBe('true');
            fireEvent.click(button);
            expect(button.getAttribute('aria-pressed')).toBe('false');
        }
    });

    it('offers the portrait size only to a block with portraits', () => {
        renderEditor();

        const field = () =>
            screen.queryByRole('radiogroup', { name: /editor\.avatar/ });

        pick('hero');
        openTab('style');
        expect(field()).toBeTruthy();

        pick('palette');
        expect(field()).toBeNull();
    });

    const tile = (name: RegExp) => screen.getByRole('button', { name });

    it('locks a block: no handles, a badge, no resize by the keyboard', () => {
        renderEditor();
        pick('palette');

        const before = field('width').value;

        fireEvent.click(tile(/editor\.lockElement/));

        expect(screen.getByTestId('locked-palette')).toBeTruthy();
        expect(screen.queryByTestId('handle-s')).toBeNull();
        expect(field('width')).toBeDisabled();

        key({ key: 'ArrowRight', shiftKey: true });
        key({ key: 'Delete' });

        expect(field('width').value).toBe(before);
        expect(said()).toContain('editor.refuse.locked');

        fireEvent.click(tile(/editor\.unlockElement/));
        expect(screen.queryByTestId('locked-palette')).toBeNull();
    });

    it('duplicates a block, selects the copy and removes it by Delete', () => {
        renderEditor();
        fireEvent.click(eye('log'));
        fireEvent.click(tile(/editor\.duplicate$/));

        expect(screen.getByTestId('row-log~2')).toBeTruthy();
        expect(screen.getByTestId('stage-log~2')).toBeTruthy();
        openTab('audienceTab');
        expect(
            screen.getByRole('radio', { name: /audiences\.dm/ })
        ).toHaveAttribute('aria-checked', 'true');

        key({ key: 'Delete' });

        expect(screen.queryByTestId('row-log~2')).toBeNull();
        expect(screen.getByTestId('stage-log')).toBeTruthy();

        key({ code: 'KeyZ', ctrlKey: true });
        expect(screen.getByTestId('row-log~2')).toBeTruthy();
    });

    it('says why a block cannot be duplicated', () => {
        renderEditor();
        pick('palette');

        const button = tile(/editor\.duplicate$/);

        expect(button.getAttribute('aria-disabled')).toBe('true');

        fireEvent.click(button);
        expect(said()).toContain('editor.refuse.noCopy');
    });

    it('has no empty english texts', () => {
        const texts = (node: unknown): string[] =>
            typeof node === 'string'
                ? [node]
                : Object.values(node as object).flatMap(texts);

        expect(texts(en).filter((text) => !text.trim())).toEqual([]);
    });
});

describe('InterfaceEditor action order', () => {
    it('lists a grip per action and offers the default order', () => {
        renderEditor();
        pick('dock');
        openTab('contentTab');

        const list = screen.getByRole('region', {
            name: /editor\.actionOrder/,
        });

        expect(
            within(list).getAllByRole('button', { name: /editor\.reorder/ })
        ).toHaveLength(list.querySelectorAll('[data-part]').length);
        expect(
            within(list).getByRole('button', { name: /editor\.defaultContent/ })
        ).toBeDisabled();
    });
});

describe('InterfaceEditor reset and leaving', () => {
    it('takes a full reset back from its message', () => {
        renderEditor();
        fireEvent.click(eye('palette'));
        click(/editor\.reset$/);

        expect(screen.getByTestId('stage-palette')).toBeTruthy();

        click(/editor\.undoReset/);

        expect(screen.queryByTestId('stage-palette')).toBeNull();
    });

    it('offers to save on the way out', async () => {
        renderEditor();
        fireEvent.click(eye('palette'));
        click(/tabs\.world/, 'link');

        for (const name of [/confirm\.stay/, /confirm\.leaveUnsaved/])
            expect(
                await screen.findByRole('button', { name })
            ).toBeTruthy();

        expect(
            screen.getByRole('button', { name: /confirm\.saveAndLeave/ })
        ).toBeTruthy();
    });
});

describe('InterfaceEditor block content', () => {
    const open = (id: string) => {
        renderEditor();
        pick(id);
        openTab('contentTab');

        return screen.getByRole('region', { name: /editor\.contentTab/ });
    };

    const partsOf = (list: HTMLElement) =>
        [...list.querySelectorAll('[data-part]')].map((el) =>
            el.getAttribute('data-part')
        );

    const eyeOf = (list: HTMLElement, id: string) =>
        within(
            list.querySelector<HTMLElement>(`[data-part="${id}"]`)!
        ).getByRole('button', { name: /editor\.showPart/ });

    it('hides a part by its eye and brings the default back', () => {
        const list = open('dm');

        expect(partsOf(list)).toEqual([
            'battle',
            'party',
            'atmosphere',
            'music',
            'soundboard',
        ]);

        fireEvent.click(eyeOf(list, 'party'));

        expect(eyeOf(list, 'party')).toHaveAttribute('aria-pressed', 'false');
        expect(screen.queryByRole('tab', { name: /blocks\.party/ })).toBeNull();

        fireEvent.click(
            within(list).getByRole('button', {
                name: /editor\.defaultContent/,
            })
        );

        expect(eyeOf(list, 'party')).toHaveAttribute('aria-pressed', 'true');
    });

    /** the reason is in the tooltip the eye opens on focus */
    const tipOf = (el: HTMLElement) => {
        act(() => el.focus());

        return screen.getByRole('tooltip').textContent;
    };

    it('does not close the last visible part', () => {
        const list = open('dm');

        for (const id of ['battle', 'party', 'atmosphere', 'music'])
            fireEvent.click(eyeOf(list, id));

        const last = eyeOf(list, 'soundboard');

        expect(last).toHaveAttribute('aria-disabled', 'true');
        expect(tipOf(last)).toContain('editor.partLast');

        fireEvent.click(last);

        expect(last).toHaveAttribute('aria-pressed', 'true');
    });

    it('does not close the settings of the menu', () => {
        const list = open('menu');

        expect(tipOf(eyeOf(list, 'settings'))).toContain('editor.partFixed');
    });

    it('reorders parts from the keyboard', async () => {
        const list = open('dm');

        const grip = within(
            list.querySelector<HTMLElement>('[data-part="battle"]')!
        ).getByRole('button', { name: /editor\.reorder/ });

        const press = async (code: string) => {
            await act(async () => {
                fireEvent.keyDown(grip, { code, key: code });
                await new Promise((done) => setTimeout(done, 0));
            });
        };

        // happy-dom lays nothing out: the rows get their places here
        const spy = vi
            .spyOn(Element.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: Element) {
                const row = this.closest('[data-part]');

                const at = row ? partsOf(list).indexOf(row.getAttribute('data-part')) : 0;

                return new DOMRect(0, at * 40, 200, 36);
            });

        await press('Space');
        await press('ArrowDown');
        await press('Space');
        spy.mockRestore();

        expect(partsOf(list).slice(0, 2)).toEqual(['party', 'battle']);
    });
});

describe('InterfaceEditor size controls', () => {
    const groups = () =>
        screen
            .queryAllByRole('radiogroup', {
                name: /editor\.(scale|scaleWhole|avatar|avatarOnly)$/,
            })
            .map((group) => group.getAttribute('aria-label'));

    const styleOf = (id: string) => {
        pick(id);
        openTab('style');

        return groups().join();
    };

    it('gives the initiative the portrait size alone and the hero both', () => {
        renderEditor();

        expect(styleOf('initiative')).toMatch(/^[^,]*editor\.avatar$/);
        expect(styleOf('hero')).toMatch(
            /editor\.scaleWhole,[^,]*editor\.avatarOnly$/
        );
        expect(styleOf('dock')).toMatch(/^[^,]*editor\.scale$/);
    });

    it('drops an old whole-block size with the portrait, in one undo step', () => {
        renderEditor({
            v: 1,
            battle: {
                blocks: {
                    ...HUD_DEFAULT_BLOCKS,
                    initiative: {
                        ...HUD_DEFAULT_BLOCKS.initiative!,
                        s: { scale: 130 },
                    },
                },
            },
        });
        pick('initiative');
        openTab('style');

        const reset = () =>
            screen.getByRole('button', { name: /editor\.resetStyle/ });

        const size = (name: string) =>
            within(
                screen.getByRole('radiogroup', { name: /editor\.avatar$/ })
            ).getByRole('radio', { name });

        const portrait = (name: string) => fireEvent.click(size(name));

        const undo = () =>
            fireEvent.keyDown(document.body, {
                key: 'z',
                code: 'KeyZ',
                ctrlKey: true,
            });

        portrait('125%');
        // back to 100% leaves no style at all only when the old size is gone
        portrait('100%');

        expect(reset()).toBeDisabled();

        undo();

        expect(size('125%')).toBeChecked();

        undo();

        expect(size('100%')).toBeChecked();
        expect(reset()).toBeEnabled();
    });
});
