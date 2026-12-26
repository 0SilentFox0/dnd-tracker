// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleMapStep } from '../BattleMapStep';

import type { BattleLibraryMap, BattleMapEditor } from '@/lib/hooks/battles';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));
vi.mock('../LibraryMapGrid', () => ({ LibraryMapGrid: () => <p>grid</p> }));
vi.mock('../BattleMapSidebar', () => ({ BattleMapSidebar: () => <p>side</p> }));
vi.mock('../GeneratorWorkbench', () => ({
    GeneratorWorkbench: ({
        onSaved,
        onCancel,
    }: {
        onSaved: (id: string) => void;
        onCancel: () => void;
    }) => (
        <div>
            <button type="button" onClick={() => onSaved('gen-1')}>
                saved
            </button>
            <button type="button" onClick={onCancel}>
                cancelled
            </button>
        </div>
    ),
}));
vi.mock('../SaveToLibraryButton', () => ({
    SaveToLibraryButton: () => null,
}));
vi.mock('@/components/battle/map', () => ({ BattleMap: () => <i /> }));
vi.mock('@/components/maps/editor/MapWorkbench', () => ({
    MapWorkbench: ({ canvas }: { canvas: React.ReactNode }) => (
        <div>{canvas}</div>
    ),
}));
vi.mock('@/lib/hooks/battle-maps', () => ({
    useActiveToolChip: () => ({
        tool: null,
        onClear: vi.fn(),
        onEscape: () => false,
    }),
    useUvttImport: () => ({ error: null, warnings: [], importFile: vi.fn() }),
}));
vi.mock('@/lib/i18n/react/use-text', () => ({
    useText: () => (s: string) => s,
}));

function setup(enabled: boolean, visible = true, canGenerate = true) {
    const setEnabled = vi.fn();

    const select = vi.fn();

    const editor = {
        state: {
            enabled,
            map: { cols: 20, rows: 12, background: null },
            tool: null,
            notice: null,
            mode: null,
            modeSupported: () => false,
        },
        actions: { setEnabled, replaceMapFromImport: vi.fn() },
        edgeEditing: undefined,
    } as unknown as BattleMapEditor;

    const library = {
        visible,
        canGenerate,
        selectedId: null,
        select,
    } as unknown as BattleLibraryMap;

    render(<BattleMapStep campaignId="c1" editor={editor} library={library} />);

    return { setEnabled, select };
}

afterEach(cleanup);

describe('BattleMapStep', () => {
    it('own source enables the map editor', () => {
        const { setEnabled } = setup(false);

        fireEvent.click(
            screen.getByRole('radio', { name: 'battleSetup.map.source.own' })
        );

        expect(setEnabled).toHaveBeenCalledWith(true);
    });

    it('library source disables the own map and shows the grid', () => {
        const { setEnabled } = setup(true);

        fireEvent.click(
            screen.getByRole('radio', {
                name: 'battleSetup.map.source.library',
            })
        );

        expect(setEnabled).toHaveBeenCalledWith(false);
        expect(screen.getByText('grid')).toBeTruthy();
    });

    it('offers only two sources without a library', () => {
        setup(false, false);

        expect(screen.getAllByRole('radio')).toHaveLength(2);
    });

    it('shows quick start on a fresh own map', () => {
        setup(true);

        expect(
            screen.getByText('battleSetup.map.quickStart.title')
        ).toBeTruthy();
    });

    it('opens the generator from the quick start and returns on cancel', () => {
        setup(true);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'battleSetup.map.quickStart.generate',
            })
        );

        expect(screen.getByRole('button', { name: 'saved' })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'cancelled' }));

        expect(
            screen.getByRole('button', {
                name: 'battleSetup.map.quickStart.generate',
            })
        ).toBeTruthy();
    });

    it('selects the generated library map and leaves the own map', () => {
        const { setEnabled, select } = setup(true);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'battleSetup.map.quickStart.generate',
            })
        );
        fireEvent.click(screen.getByRole('button', { name: 'saved' }));

        expect(setEnabled).toHaveBeenCalledWith(false);
        expect(select).toHaveBeenCalledWith('gen-1');
    });

    it('has no generate tile when generation is unavailable', () => {
        setup(true, true, false);

        expect(
            screen.queryByRole('button', {
                name: 'battleSetup.map.quickStart.generate',
            })
        ).toBeNull();
    });

    it('does not repeat the source buttons in the no-map state', () => {
        setup(false);

        expect(screen.getAllByRole('radio')).toHaveLength(3);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('hides the quick start after dismissing it', () => {
        setup(true);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'battleSetup.map.quickStart.dismiss',
            })
        );

        expect(
            screen.queryByText('battleSetup.map.quickStart.title')
        ).toBeNull();
    });
});
