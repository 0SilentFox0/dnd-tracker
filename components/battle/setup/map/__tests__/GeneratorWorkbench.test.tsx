// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GeneratorWorkbench } from '../GeneratorWorkbench';

const h = vi.hoisted(() => ({
    run: vi.fn(),
    setup: vi.fn(),
    battleMap: vi.fn(),
    scene: { stamps: [] } as object | null,
    terrain: null as object | null,
}));

vi.mock('@/components/terrain/battle/BattleTerrainEditor', () => ({
    BattleTerrainSurface: (props: { onClose(saved: boolean): void }) => (
        <button type="button" onClick={() => props.onClose(true)}>
            terrain-surface
        </button>
    ),
}));

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));
vi.mock('@/lib/hooks/battle-maps', () => ({
    useGeneratorSetup: (...args: unknown[]) => {
        h.setup(...args);

        return {
            generator: {
                size: {
                    dims: { cols: 12, rows: 9, gridType: 'square' },
                    editable: true,
                },
                draft: { scene: h.scene, revision: 3, issues: [] },
            },
            accept: { run: h.run, isPending: false },
            terrain: h.terrain,
        };
    },
}));
vi.mock('@/components/battle/map', () => ({
    BattleMap: (props: unknown) => {
        h.battleMap(props);

        return <i data-testid="map" />;
    },
}));
vi.mock('@/components/maps/editor/MapWorkbench', () => ({
    MapWorkbench: ({
        canvas,
        sidebar,
    }: {
        canvas: React.ReactNode;
        sidebar: React.ReactNode;
    }) => (
        <div>
            {canvas}
            {sidebar}
        </div>
    ),
}));
vi.mock('@/components/battle/map/panels/generator/GeneratorPanel', () => ({
    GeneratorPanel: ({
        accept,
        onCancel,
    }: {
        accept: { label: string; onAccept: () => void };
        onCancel: () => void;
    }) => (
        <div>
            <button type="button" onClick={accept.onAccept}>
                {accept.label}
            </button>
            <button type="button" onClick={onCancel}>
                cancel
            </button>
        </div>
    ),
}));

const DIMS = { cols: 20, rows: 12, gridType: 'hex' } as const;

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    h.scene = { stamps: [] };
    h.terrain = null;
});

describe('GeneratorWorkbench', () => {
    it('opens the terrain editor with the generated scene instead of the preview map', () => {
        const close = vi.fn();

        h.terrain = {
            generated: { scene: { mode: 'battle' }, masks: {} },
            owner: { ensureOwner: vi.fn(), saveBase: vi.fn() },
            close,
        };

        render(
            <GeneratorWorkbench campaignId="c1" onSaved={vi.fn()} onCancel={vi.fn()} initialDims={DIMS} />
        );

        expect(screen.queryByTestId('map')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'terrain-surface' }));

        expect(close).toHaveBeenCalledWith(true);
    });

    it('previews the draft on the map without a background', () => {
        render(
            <GeneratorWorkbench
                campaignId="c1"
                onSaved={vi.fn()}
                onCancel={vi.fn()}
                initialDims={DIMS}
            />
        );

        const props = h.battleMap.mock.calls[0]?.[0] as {
            map: Record<string, unknown>;
            editing: { art: { scene: unknown; revision: number } | null };
        };

        expect(props.map).toMatchObject({
            cols: 12,
            rows: 9,
            background: null,
            plainGrid: true,
        });
        expect(props.editing.art).toMatchObject({
            scene: h.scene,
            revision: 3,
        });
    });

    it('shows no art preview without a scene', () => {
        h.scene = null;

        render(
            <GeneratorWorkbench
                campaignId="c1"
                onSaved={vi.fn()}
                onCancel={vi.fn()}
                initialDims={DIMS}
            />
        );

        const props = h.battleMap.mock.calls[0]?.[0] as {
            editing: { art: unknown };
        };

        expect(props.editing.art).toBeNull();
    });

    it('accepts through the setup hook and forwards cancel', () => {
        const onCancel = vi.fn();

        render(
            <GeneratorWorkbench
                campaignId="c1"
                onSaved={vi.fn()}
                onCancel={onCancel}
                initialDims={DIMS}
            />
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'maps.generator.accept' })
        );

        expect(h.run).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'cancel' }));

        expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('starts the generator from the current map size', () => {
        render(
            <GeneratorWorkbench
                campaignId="c1"
                onSaved={vi.fn()}
                onCancel={vi.fn()}
                initialDims={DIMS}
            />
        );

        expect(h.setup).toHaveBeenCalledWith('c1', expect.any(Function), DIMS);
    });
});
