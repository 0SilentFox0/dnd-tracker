// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorSidebar } from '../EditorSidebar';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));

vi.mock('../art/ArtPanel', () => ({ ArtPanel: () => <div>art-panel</div> }));
vi.mock('../TilePalettePanel', () => ({
    TilePalettePanel: () => <div>tile-palette</div>,
}));
vi.mock('../UvttImportSection', () => ({ UvttImportSection: () => null }));
vi.mock('@/components/battle/setup/map/shared/MapBackgroundSection', () => ({
    MapBackgroundSection: () => <div>background-section</div>,
}));
vi.mock('@/components/battle/setup/map/shared/MapCellToolsSection', () => ({
    ART_CELL_TOOLS: [],
    MapCellToolsSection: ({ tools }: { tools?: unknown[] }) => (
        <div data-testid={tools ? 'art-cells' : 'all-cells'}>cells-section</div>
    ),
}));
vi.mock('@/components/battle/setup/map/shared/MapToolButtons', () => ({
    EDGE_TOOLS: [],
    DoorToolOptions: () => null,
    ToolButtons: () => null,
}));

afterEach(cleanup);

type Mode = 'map' | 'art' | 'objects';

const PANEL = { map: 'background', art: 'art', objects: 'objects' } as const;

function setup({
    mode,
    artActive = false,
    tileDirty = false,
    painted = false,
    panel,
}: {
    mode: Mode;
    artActive?: boolean;
    painted?: boolean;
    tileDirty?: boolean;
    panel?: string;
}) {
    const selectMode = vi.fn();

    return render(
        <EditorSidebar
            draft={
                {
                    isDirty: false,
                    editor: {
                        state: { grid: 'square', tool: null },
                        actions: {},
                    },
                } as never
            }
            workspace={
                {
                    mode,
                    modes: ['map', 'art', 'objects'],
                    selectMode,
                    panel:
                        panel ??
                        (mode === 'map' && artActive ? 'cells' : PANEL[mode]),
                    tileEditor: {
                        canUndo: true,
                        canRedo: false,
                        undo: vi.fn(),
                        redo: vi.fn(),
                        isDirty: tileDirty,
                    },
                } as never
            }
            uvtt={{ error: null, warnings: [], importFile: vi.fn() } as never}
            tileSave={
                { save: vi.fn(), isPending: false, isError: false } as never
            }
            art={
                {
                    editor: {
                        active: artActive,
                        isDirty: false,
                        canUndo: true,
                        canRedo: true,
                        undo: vi.fn(),
                        redo: vi.fn(),
                    },
                    save: {},
                    generator: {},
                    terrain: { owned: painted },
                    detaching: { detach: vi.fn(), isPending: false },
                } as never
            }
            onSelectPanel={vi.fn()}
        />
    );
}

const queryButton = (name: string) => screen.queryByRole('button', { name });

describe('EditorSidebar', () => {
    it('shows save objects, undo, redo and the hint in objects mode', () => {
        setup({ mode: 'objects' });

        expect(queryButton('maps.editor.tiles.save')).toBeTruthy();
        expect(queryButton('maps.editor.tiles.undo')).toBeTruthy();
        expect(queryButton('maps.editor.tiles.redo')).toBeTruthy();
        expect(screen.getByText('maps.editor.modes.objectsHint')).toBeTruthy();
    });

    it('has no tool tab grid in art mode, only undo and redo', () => {
        setup({ mode: 'art', artActive: true });

        expect(screen.queryByTestId('tool-tabs-bar')).toBeNull();
        expect(queryButton('maps.editor.tiles.undo')).toBeTruthy();
        expect(queryButton('maps.editor.tiles.save')).toBeNull();
    });

    it('has no dangling aria references', () => {
        const { container } = setup({ mode: 'map' });

        for (const attr of ['aria-controls', 'aria-labelledby'])
            for (const el of container.querySelectorAll(`[${attr}]`))
                for (const id of (el.getAttribute(attr) ?? '').split(' '))
                    expect(document.getElementById(id)).not.toBeNull();
    });

    it('hides undo and redo in art mode until art is active', () => {
        setup({ mode: 'art', artActive: false });

        expect(queryButton('maps.editor.tiles.undo')).toBeNull();
        expect(queryButton('maps.editor.tiles.redo')).toBeNull();
    });

    it('shows only cells in map mode while art is active', () => {
        setup({ mode: 'map', artActive: true });

        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.background' })
        ).toBeNull();
        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.edges' })
        ).toBeNull();
        expect(screen.getByText('cells-section')).toBeTruthy();
        expect(queryButton('maps.editor.tiles.save')).toBeNull();
    });

    it('shows the three map panels in map mode without art', () => {
        setup({ mode: 'map' });

        for (const id of ['background', 'cells', 'edges'])
            expect(
                screen.getByRole('tab', { name: `maps.editor.panels.${id}` })
            ).toBeTruthy();
    });

    it('marks the objects mode dirty from another mode', () => {
        setup({ mode: 'art', artActive: true, tileDirty: true });

        expect(
            screen.getByRole('tab', {
                name: 'maps.editor.panels.objects maps.editor.modes.unsaved',
            })
        ).toBeTruthy();
    });

    it('leaves a painted map only its cells, and says where the rest is edited', () => {
        setup({ mode: 'map', painted: true, panel: 'cells' });

        expect(screen.getByTestId('art-cells')).toBeTruthy();
        expect(screen.queryByText('background-section')).toBeNull();
        expect(
            screen.queryByRole('tab', { name: 'maps.editor.panels.edges' })
        ).toBeNull();

        cleanup();
        setup({ mode: 'art', painted: true });

        expect(
            screen.getByText('maps.editor.panelDescription.terrain')
        ).toBeTruthy();
    });
});
