// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    KeptStateContext,
    useKeptState,
} from '@/lib/hooks/world/interface/useKeptState';
import { useWorldHudGrid } from '@/lib/hooks/world/interface/useWorldHudGrid';
import { useWorldLists } from '@/lib/hooks/world/interface/useWorldLists';
import { HudSlotContext } from '@/lib/utils/common/hud-layout/slot-context';

afterEach(cleanup);

const editor = (tree: boolean, layers: boolean) => {
    const set = { tree: vi.fn(), layers: vi.fn() };

    return {
        set,
        value: {
            dialogs: { tree: { open: tree, set: set.tree } },
            layers: { panel: { open: layers, set: set.layers } },
        } as unknown as Parameters<typeof useWorldLists>[0],
    };
};

describe('useWorldLists', () => {
    it('closes the other list only in the grid', () => {
        const grid = editor(true, false);

        renderHook(() =>
            useWorldLists(grid.value, true)
        ).result.current.layers.set(true);

        expect(grid.set.tree).toHaveBeenCalledWith(false);

        const screen = editor(true, false);

        renderHook(() =>
            useWorldLists(screen.value, false)
        ).result.current.layers.set(true);

        expect(screen.set.tree).not.toHaveBeenCalled();
    });
});

describe('useKeptState', () => {
    const store = new Map<string, unknown>();

    function Field() {
        const [value, setValue] = useKeptState('k', '');

        return (
            <input
                aria-label="draft"
                value={value}
                onChange={(e) => setValue(e.target.value)}
            />
        );
    }

    const slot = {
        side: 'left',
        flow: 'row',
        px: { w: 100, h: 50 },
    } as const;

    const tree = (place: 'inline' | 'slot' | 'closed'): ReactNode => (
        <KeptStateContext value={store}>
            {place === 'inline' && <Field />}
            {place === 'slot' && (
                <HudSlotContext value={slot}>
                    <Field />
                </HudSlotContext>
            )}
        </KeptStateContext>
    );

    it('survives a move and is forgotten on close', () => {
        const view = render(tree('inline'));

        const field = () => view.getByLabelText('draft') as HTMLInputElement;

        fireEvent.change(field(), { target: { value: 'draft' } });
        view.rerender(tree('slot'));

        expect(field().value).toBe('draft');

        view.rerender(tree('closed'));
        view.rerender(tree('inline'));

        expect(field().value).toBe('');
    });

    it('starts clean after a key remount in the same place', () => {
        const tree = (key: string) => (
            <KeptStateContext value={store}>
                <Field key={key} />
            </KeptStateContext>
        );

        const view = render(tree('a'));

        const field = () => view.getByLabelText('draft') as HTMLInputElement;

        fireEvent.change(field(), { target: { value: 'old' } });
        view.rerender(tree('b'));

        expect(field().value).toBe('');
    });
});

describe('useWorldHudGrid', () => {
    it('is off without a layout', () => {
        const client = new QueryClient({
            defaultOptions: { queries: { enabled: false } },
        });

        const { result } = renderHook(
            () =>
                useWorldHudGrid({
                    campaignId: 'c1',
                    viewer: 'dm',
                    active: true,
                    open: {
                        lists: false,
                        places: true,
                        work: null,
                        filters: false,
                    },
                }),
            {
                wrapper: ({ children }) => (
                    <QueryClientProvider client={client}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );

        expect(result.current.grid).toBeNull();
    });
});
