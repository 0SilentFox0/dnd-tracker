// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ArtPanel } from '../ArtPanel';

import { ConfirmContext } from '@/lib/hooks/common/confirm-context';
import { makeT } from '@/lib/i18n/test/mock-t';

const detach = vi.hoisted(() => vi.fn());

vi.mock('next-intl', async (orig) => ({
    ...(await orig<object>()),
    useTranslations: (namespace?: string) => makeT(namespace),
}));
vi.mock('@/components/battle/map/panels/generator/GeneratorPanel', () => ({
    GeneratorPanel: ({ accept }: { accept: { label: string } }) => (
        <div data-testid="generator-panel">{accept.label}</div>
    ),
}));
vi.mock('../StampPalette', () => ({ StampPalette: () => <p>palette</p> }));
vi.mock('../StampControls', () => ({ StampControls: () => <p>controls</p> }));
vi.mock('@/lib/hooks/battle-maps/useFreshMapSaveBase', () => ({
    useFreshMapSaveBase: () => vi.fn(),
}));
vi.mock('@/lib/hooks/battle-maps/useMapArt', () => ({
    useDeleteMapArt: () => ({ mutateAsync: detach, isPending: false }),
}));

afterEach(() => {
    cleanup();
    detach.mockReset();
});

const save = {
    save: vi.fn(),
    phase: 'idle',
    needsBake: true,
    lastBake: null,
    isSaving: false,
};

function makeArt(overrides: Record<string, unknown> = {}) {
    return {
        active: true,
        scene: {
            lights: [],
            ambient: { tint: '#000000', darkness: 0 },
        },
        tool: null,
        setTool: vi.fn(),
        clearNotice: vi.fn(),
        start: vi.fn(),
        reset: vi.fn(),
        setAmbient: vi.fn(),
        brush: { size: 1, setSize: vi.fn() },
        materials: { set: vi.fn() },
        lights: { selectedId: null },
        ...overrides,
    };
}

function makeGenerator(overrides: Record<string, unknown> = {}) {
    return {
        open: false,
        setOpen: vi.fn(),
        apply: vi.fn(),
        generator: {},
        preview: null,
        ...overrides,
    };
}

const host = (owned: boolean) =>
    ({
        owned,
        refresh: vi.fn(),
        draft: { editor: { state: { map: { cols: 2, rows: 2 } } }, name: { value: 'M' } },
    }) as never;

function renderPanel(
    art: ReturnType<typeof makeArt>,
    confirm: boolean,
    generator = makeGenerator()
) {
    render(
        <ConfirmContext.Provider value={(async () => confirm) as never}>
            <ArtPanel
                art={art as never}
                generator={generator as never}
                artSave={save as never}
                ids={{ campaignId: 'c1', mapId: 'm1' }}
                terrain={host(false)}
            />
        </ConfirmContext.Provider>
    );
}

describe('ArtPanel with terrain', () => {
    it('shows only the terrain launcher, never legacy tools or bake, for a terrain map', () => {
        const art = makeArt({ active: false });

        render(
            <ConfirmContext.Provider value={(async () => true) as never}>
                <ArtPanel
                    art={art as never}
                    generator={makeGenerator() as never}
                    artSave={save as never}
                    ids={{ campaignId: 'c1', mapId: 'm1' }}
                    terrain={host(true)}
                />
            </ConfirmContext.Provider>
        );

        expect(screen.getByRole('button', { name: 'terrain.battle.open' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'maps.editor.art.start' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'maps.editor.art.bake' })).toBeNull();
    });
});

describe('ArtPanel', () => {
    it('offers only the terrain launcher while art is inactive', () => {
        renderPanel(makeArt({ active: false }), true);

        expect(screen.getByRole('button', { name: 'terrain.battle.open' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'maps.editor.art.start' })).toBeNull();
    });

    it('picks a tool and enables baking only when the background is stale', () => {
        const art = makeArt();

        renderPanel(art, true);
        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.tool.wall' })
        );

        expect(art.setTool).toHaveBeenCalledWith('wall');
        expect(
            (
                screen.getByRole('button', {
                    name: 'maps.editor.art.bake',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false);
        expect(screen.getByText('maps.editor.art.bakeStale')).toBeTruthy();
    });

    it('keeps the bake button in a sticky footer and drops the stale notice on a fresh map', () => {
        const original = save.needsBake;

        save.needsBake = false;

        try {
            renderPanel(makeArt(), true);

            const bake = screen.getByRole('button', {
                name: 'maps.editor.art.bake',
            });

            expect((bake as HTMLButtonElement).disabled).toBe(true);

            const footer = bake.closest('[data-testid="art-actions"]');

            expect(footer?.className).toContain('sticky');
            expect(footer?.className).toContain('bg-hud-panel');
            expect(screen.queryByText('maps.editor.art.bakeStale')).toBeNull();
        } finally {
            save.needsBake = original;
        }
    });

    it('keeps the art when detaching is not confirmed', async () => {
        const art = makeArt();

        renderPanel(art, false);
        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.detach' })
        );
        await Promise.resolve();

        expect(detach).not.toHaveBeenCalled();
        expect(art.reset).not.toHaveBeenCalled();
    });

    it('deletes the art and resets the editor after confirmation', async () => {
        const art = makeArt();

        renderPanel(art, true);
        fireEvent.click(
            screen.getByRole('button', { name: 'maps.editor.art.detach' })
        );
        await vi.waitFor(() => expect(art.reset).toHaveBeenCalledTimes(1));

        expect(detach).toHaveBeenCalledTimes(1);
    });

    it('puts the atmosphere above the tools, collapsed by default', () => {
        renderPanel(makeArt(), true);

        const trigger = screen.getByRole('button', {
            name: 'maps.editor.art.ambient',
        });

        expect(trigger.getAttribute('aria-expanded')).toBe('false');

        const tools = screen.getByRole('heading', {
            name: 'maps.editor.art.tools',
        });

        expect(
            trigger.compareDocumentPosition(tools) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();

        fireEvent.click(trigger);

        expect(trigger.getAttribute('aria-expanded')).toBe('true');
    });

    it('switches between placing and selecting stamps inside the stamp settings', () => {
        const art = makeArt({
            tool: 'stamp-select',
            scene: {
                lights: [],
                stamps: [],
                ambient: { tint: '#000', darkness: 0 },
            },
            stamps: { selectedId: null, setAsset: vi.fn() },
        });

        renderPanel(art, true);
        fireEvent.click(
            screen.getByRole('radio', { name: 'maps.editor.art.stampPlace' })
        );

        expect(art.setTool).toHaveBeenCalledWith('stamp');
    });

    it('tells that later darkness changes do not alter existing battles', () => {
        renderPanel(makeArt(), true);

        expect(screen.getByText('mapStamps.ambientNote')).toBeTruthy();
    });

    it.each([false, true])('opens the generator (art active: %s)', (active) => {
        const generator = makeGenerator();

        renderPanel(makeArt({ active }), true, generator);
        fireEvent.click(
            screen.getByRole('button', { name: 'maps.generator.open' })
        );

        expect(generator.setOpen).toHaveBeenCalledWith(true);
    });

    it('swaps the tools for the generator panel while it is open', () => {
        renderPanel(makeArt(), true, makeGenerator({ open: true }));

        expect(screen.getByTestId('generator-panel')).toHaveTextContent(
            'maps.generator.apply'
        );
        expect(
            screen.queryByRole('button', { name: 'maps.editor.art.tool.wall' })
        ).toBeNull();
    });
});
