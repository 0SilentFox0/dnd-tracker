/**
 * @vitest-environment happy-dom
 */
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    renderHook,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    getUiLayout: vi.fn(),
    saveUiLayout: vi.fn(),
}));

vi.mock('@/lib/api/battle-interface', () => ({
    getUiLayout: m.getUiLayout,
    saveUiLayout: m.saveUiLayout,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { uiLayoutKeys, useLayoutEditor } from '../index';

import { BATTLE_SCREEN } from '@/components/battle-interface/screen';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import {
    HUD_DEFAULT_BLOCKS,
    HUD_PRESETS,
    ORDERABLE_ACTIONS,
} from '@/lib/constants/battle/hud';
import type { UiLayoutView } from '@/types/battle/interface';

const reversed = [...ORDERABLE_ACTIONS].reverse();

function setup(seed: UiLayoutView = { version: 3, layout: null }) {
    const client = new QueryClient();

    client.setQueryData(uiLayoutKeys.view('c1'), seed);

    const hook = renderHook(() => useLayoutEditor('c1', BATTLE_SCREEN), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                <ConfirmProvider>{children}</ConfirmProvider>
            </QueryClientProvider>
        ),
    });

    return { ...hook, client };
}

type Hook = ReturnType<typeof setup>['result'];

const toggleTimer = (result: Hook) =>
    act(() => result.current.edit.toggle('timer', true));

const startSave = (result: Hook) => {
    let done: Promise<unknown> | undefined;

    act(() => {
        done = result.current.save.run();
    });

    return () => act(async () => done);
};

const answer = async (name: RegExp) => {
    const button = await screen.findByRole('button', { name });

    act(() => void fireEvent.click(button));
};

beforeEach(() => {
    m.saveUiLayout.mockImplementation(async (_, body) => ({
        version: body.baseVersion + 1,
        layout: body.layout && { v: 1, battle: body.layout },
    }));
});

afterEach(() => {
    cleanup();
    m.getUiLayout.mockReset();
    m.saveUiLayout.mockReset();
});

describe('useLayoutEditor block content', () => {
    const hideLog = (result: Hook) =>
        act(() => result.current.edit.parts('menu', { hidden: ['log'] }));

    it('changes the content without switching the grid on, and undoes it', async () => {
        const { result } = setup();

        hideLog(result);

        expect(result.current.draft.standard).toBe(true);
        expect(result.current.draft.clean).toBe(false);
        expect(result.current.save.dirty).toBe(true);

        await startSave(result)();

        expect(m.saveUiLayout.mock.calls[0][1].layout).toEqual({
            parts: { menu: { hidden: ['log'] } },
        });

        act(() => result.current.edit.undo());

        expect(result.current.draft.parts).toEqual({});
    });

    it('keeps content and order under any preset, «standard» too; reset clears', () => {
        const { result } = setup();

        hideLog(result);
        act(() => result.current.edit.preset('video'));

        expect(result.current.draft.parts.menu).toEqual({ hidden: ['log'] });

        act(() => result.current.edit.order(reversed));
        act(() => result.current.edit.preset('standard'));

        expect(result.current.draft.standard).toBe(true);
        expect(result.current.draft.parts.menu).toEqual({ hidden: ['log'] });
        expect(result.current.draft.actions).toEqual(reversed);

        act(() => result.current.edit.reset());

        expect(result.current.draft.parts).toEqual({});
        expect(result.current.draft.actions).toEqual(ORDERABLE_ACTIONS);
        expect(result.current.draft.clean).toBe(true);
    });

    it('resets the content of one block with the block', () => {
        const { result } = setup();

        hideLog(result);
        act(() => result.current.edit.order(reversed));

        expect(result.current.edit.contentChanged('menu')).toBe(true);
        expect(result.current.edit.contentChanged('dock')).toBe(true);

        act(() => result.current.edit.resetBlock('menu'));

        expect(result.current.draft.parts).toEqual({});
        expect(result.current.draft.actions).toEqual(reversed);
        expect(result.current.draft.standard).toBe(true);

        act(() => result.current.edit.resetBlock('dock'));

        expect(result.current.draft.actions).toEqual(ORDERABLE_ACTIONS);
    });
});

describe('useLayoutEditor', () => {
    it('starts from the standard screen and is clean', () => {
        const { result } = setup();

        expect(result.current.draft.standard).toBe(true);
        expect(result.current.draft.blocks).toEqual(HUD_DEFAULT_BLOCKS);
        expect(result.current.draft.actions).toEqual(ORDERABLE_ACTIONS);
        expect(result.current.save.dirty).toBe(false);
    });

    it('turns the grid on with the first edit and undoes it', () => {
        const { result } = setup();

        toggleTimer(result);

        expect(result.current.draft.standard).toBe(false);
        expect(result.current.draft.blocks.timer).toBeTruthy();
        expect(result.current.save.dirty).toBe(true);

        act(() => result.current.edit.undo());

        expect(result.current.draft.standard).toBe(true);
        expect(result.current.save.dirty).toBe(false);

        act(() => result.current.edit.redo());

        expect(result.current.draft.blocks.timer).toBeTruthy();
    });

    it('does not turn the grid on for a change that changes nothing', () => {
        const { result } = setup();

        act(() => result.current.selected.select('dock'));
        act(() => result.current.edit.move('br'));
        act(() => result.current.edit.toggle('dock', false));
        act(() => result.current.edit.resize({ w: 12, h: 3 }));

        expect(result.current.draft.standard).toBe(true);
    });

    it('marks the zones of the selected block and moves it', () => {
        const { result } = setup();

        expect(result.current.view.zones.br).toBe('foreign');

        act(() => result.current.selected.select('dock'));

        // the hero cannot go where the turn block stands
        expect(result.current.view.zones.bl).toBe('busy');

        act(() => result.current.edit.preset('moreMap'));
        act(() => result.current.selected.select('palette'));

        expect(result.current.view.zones).toMatchObject({
            l1: 'free',
            r1: 'swap',
            tl: 'foreign',
        });
        expect(result.current.view.swaps.r1).toBe('dm');

        act(() => result.current.edit.move('r1'));

        expect(result.current.draft.blocks.palette?.z).toBe('r1');
        expect(result.current.draft.blocks.dm?.z).toBe('l1');
    });

    it('spaces, styles and locks a block, each one a history step', () => {
        const { result } = setup();

        act(() => result.current.edit.space('dm', { m: 8 }));
        act(() => result.current.edit.style('dm', { bg: 60 }));
        act(() => result.current.edit.lock('dm', true));

        expect(result.current.draft.blocks.dm).toMatchObject({
            m: 8,
            s: { bg: 60 },
            lock: true,
        });
        expect(result.current.view.resolved?.placed.dm?.style).toEqual({
            bg: 60,
        });

        act(() => result.current.edit.undo());

        expect(result.current.draft.blocks.dm).not.toHaveProperty('lock');
    });

    it('does not turn the grid on for a default style', () => {
        const { result } = setup();

        act(() => result.current.edit.style('dm', { scale: 100 }));
        act(() => result.current.edit.lock('dm', false));

        expect(result.current.draft.standard).toBe(true);
    });

    it('resolves the screen for the chosen viewer and size', () => {
        const { result } = setup();

        expect(result.current.view.resolved?.placed.dm).toBeTruthy();

        act(() => result.current.view.setViewer('player'));
        act(() => result.current.view.setScreen({ w: 1366, h: 768 }));

        expect(result.current.view.resolved?.placed.dm).toBeUndefined();
        expect(result.current.view.resolved?.placed.audio).toBeTruthy();
        expect(result.current.view.screen).toEqual({ w: 1366, h: 768 });
    });

    const portrait = (result: Hook, avatar: 100 | 150) =>
        act(() => result.current.edit.style('hero', { avatar }));

    it('grows the hero for a larger portrait in one undo step', () => {
        const { result } = setup();

        act(() => result.current.edit.toggle('call', false));
        portrait(result, 150);

        expect(result.current.draft.blocks.hero).toMatchObject({
            h: 5,
            s: { avatar: 150 },
        });
        expect(result.current.view.portraitShort('hero')).toBeNull();

        act(() => result.current.edit.undo());

        expect(result.current.draft.blocks.hero).toEqual(
            HUD_DEFAULT_BLOCKS.hero
        );
    });

    it('keeps the grown block when the portrait goes back to 100%', () => {
        const { result } = setup();

        act(() => result.current.edit.toggle('call', false));
        portrait(result, 150);
        portrait(result, 100);

        expect(result.current.draft.blocks.hero?.h).toBe(5);
    });

    it('says what holds the portrait back when a neighbour stops the growth', () => {
        const { result } = setup();

        // the call block stands right above the hero
        portrait(result, 150);

        expect(result.current.draft.blocks.hero?.h).toBe(4);
        expect(result.current.view.portraitShort('hero')).toBe('h');
    });

    it('does not resize a locked block for its portrait', () => {
        const { result } = setup();

        act(() => result.current.edit.toggle('call', false));
        act(() => result.current.edit.lock('hero', true));
        portrait(result, 150);

        expect(result.current.draft.blocks.hero?.h).toBe(4);
        expect(result.current.view.portraitShort('hero')).toBe('h');
    });

    it('stores nothing after «standard»', async () => {
        const { result } = setup({
            version: 3,
            layout: { v: 1, battle: { blocks: HUD_PRESETS.video } },
        });

        expect(result.current.draft.standard).toBe(false);

        act(() => result.current.edit.preset('standard'));
        await startSave(result)();

        expect(m.saveUiLayout).toHaveBeenCalledWith('c1', {
            screen: 'battle',
            baseVersion: 3,
            layout: null,
        });
        expect(result.current.save.dirty).toBe(false);
    });

    it('saves only the order without turning the grid on', async () => {
        const { result, client } = setup();

        act(() => result.current.edit.order(reversed));

        expect(result.current.draft.standard).toBe(true);

        await startSave(result)();

        expect(m.saveUiLayout).toHaveBeenCalledWith('c1', {
            screen: 'battle',
            baseVersion: 3,
            layout: { actions: reversed },
        });
        expect(client.getQueryData(uiLayoutKeys.view('c1'))).toMatchObject({
            version: 4,
        });
        expect(result.current.draft.actions).toEqual(reversed);
    });

    describe('saved elsewhere (409)', () => {
        const theirs: UiLayoutView = {
            version: 7,
            layout: { v: 1, battle: { blocks: HUD_PRESETS.moreMap } },
        };

        beforeEach(() => {
            m.saveUiLayout.mockRejectedValueOnce(
                new ApiError('conflict', 409, '/interface')
            );
            m.getUiLayout.mockResolvedValue(theirs);
        });

        it('«mine» writes the draft over the new version', async () => {
            const { result } = setup();

            act(() => result.current.edit.preset('video'));

            const settle = startSave(result);

            await answer(/mine/);
            await settle();

            expect(m.saveUiLayout).toHaveBeenLastCalledWith('c1', {
                screen: 'battle',
                baseVersion: 7,
                layout: { blocks: HUD_PRESETS.video },
            });
            expect(result.current.save.dirty).toBe(false);
        });

        it('«saved one» replaces the draft', async () => {
            const { result } = setup();

            act(() => result.current.edit.preset('video'));

            const settle = startSave(result);

            await answer(/theirs/);
            await settle();

            expect(m.saveUiLayout).toHaveBeenCalledTimes(1);
            await waitFor(() =>
                expect(result.current.draft.blocks).toEqual(HUD_PRESETS.moreMap)
            );
            expect(result.current.save.dirty).toBe(false);
        });
    });
});
