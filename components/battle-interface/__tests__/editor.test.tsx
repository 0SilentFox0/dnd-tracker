/**
 * @vitest-environment happy-dom
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import {
    resetHudVisibility,
    toggleHudBlock,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import en from '@/messages/en/battleInterface.json';

const fetched = vi.fn();

function renderEditor() {
    const client = new QueryClient();

    client.setQueryData(uiLayoutKeys.view('c1'), { version: 0, layout: null });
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

/** Picks a block in the list: the stage has a button of the same name */
const pick = (id: string) =>
    fireEvent.click(
        within(screen.getByTestId(`row-${id}`)).getByRole('button')
    );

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

        const zone = screen.getByRole('button', { name: /zones\.b2/ });

        fireEvent.click(zone);

        expect(screen.getByText(/zones\.b2/, { selector: 'p' })).toBeTruthy();

        const width = () =>
            screen.getByRole('button', { name: /editor\.width.*bigger/ });

        const output = () =>
            width().parentElement?.querySelector('output')?.textContent;

        const before = Number(output());

        fireEvent.click(width());

        expect(Number(output())).toBe(before + 1);
    });

    it('does not let a block into a taken zone', () => {
        renderEditor();

        pick('dock');

        const taken = screen.getByRole('button', {
            name: /zones\.bl\. .*busy/,
        });

        expect(taken).toBeDisabled();
    });

    it('shows the player neither the DM panel nor the map tools', () => {
        renderEditor();

        expect(screen.getByTestId('stage-dm')).toBeTruthy();

        click(/editor\.viewerPlayer/, 'radio');

        expect(screen.queryByTestId('stage-dm')).toBeNull();
        expect(screen.queryByTestId('stage-palette')).toBeNull();
        expect(screen.queryByTestId('row-dm')).toBeNull();
        expect(screen.getByTestId('stage-audio')).toBeTruthy();
    });

    it('gives the required blocks a lock instead of a switch', () => {
        renderEditor();

        for (const [id, spec] of Object.entries(HUD_BLOCKS)) {
            const row = screen.queryByTestId(`row-${id}`);

            if (!row) continue;

            expect(!!row.querySelector('[role="switch"]')).toBe(!spec.required);
        }
    });

    it('previews the blocks with real content and sends nothing', () => {
        renderEditor();

        const preview = (id: string) =>
            screen.getByTestId(`stage-${id}`).querySelector('[data-preview]');

        expect(preview('topbar')?.textContent).toContain('battle.topBar.round');
        expect(preview('initiative')?.textContent).toContain('Knight');
        expect(preview('dock')?.textContent).toContain('battle.dock.endTurn');
        expect(preview('dm')?.textContent).toContain('blocks.dm');

        click(/presets\.video/, 'radio');
        expect(preview('party')?.textContent).toContain('Knight');

        click(/presets\.standard/, 'radio');

        for (const id of ['timer', 'log'])
            fireEvent.click(
                within(screen.getByTestId(`row-${id}`)).getByRole('switch')
            );

        expect(preview('timer')?.textContent).toContain('90');
        expect(preview('log')?.textContent).toContain('battle.log');
        click(/editor\.viewerPlayer/, 'radio');

        expect(fetched).not.toHaveBeenCalled();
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

        fireEvent.click(
            within(screen.getByTestId('row-timer')).getByRole('switch')
        );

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

        for (const name of [/presets\.standard/, /viewerDm/, /viewerPlayer/])
            expect(screen.getByRole('radio', { name })).toBeTruthy();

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
        expect(screen.queryByTestId('resize-handle')).toBeNull();
        expect(screen.queryByRole('button', { name: /zones\./ })).toBeNull();
        expect(screen.getByTestId('stage-palette')).toBeTruthy();

        click(/editor\.exitPreview/);

        expect(screen.getByTestId('row-palette')).toBeTruthy();
    });

    it('looks through the eyes of a player and gives the viewer back', () => {
        renderEditor();

        click(/editor\.playerEyes/, 'switch');

        expect(screen.queryByTestId('stage-dm')).toBeNull();
        expect(screen.queryByTestId('row-dock')).toBeNull();

        click(/editor\.playerEyes/, 'switch');

        expect(screen.getByTestId('stage-dm')).toBeTruthy();
        expect(screen.getByTestId('row-dm')).toBeTruthy();
    });

    it('has no empty english texts', () => {
        const texts = (node: unknown): string[] =>
            typeof node === 'string'
                ? [node]
                : Object.values(node as object).flatMap(texts);

        expect(texts(en).filter((text) => !text.trim())).toEqual([]);
    });
});
