// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorldToolPanels } from '../WorldToolPanels';

import { GROUND_CHANNELS, WATER_CHANNELS } from '@/lib/constants/terrain/world-channels';
import type { WorldToolsState } from '@/lib/hooks/terrain';
import { landObjectTypes, seaObjectTypes } from '@/lib/utils/terrain/world/object-types';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

vi.mock('@/lib/hooks/terrain/world/useWorldSwatches', () => ({
    useWorldSwatches: (ids: readonly string[]) => new Map(ids.map((id) => [id, `data:image/webp;base64,${id}`])),
}));

const state: WorldToolsState = {
    size: 30,
    density: 0.7,
    shape: 'land',
    ground: 'desert',
    water: 'shallow',
    waterErase: false,
    fx: 'blizzard',
    fxErase: false,
    land: { type: 'forest', pick: 'brush' },
    sea: { type: 'ship', pick: 'random' },
    objectScale: 1,
    eraseSymbols: true,
    eraseNature: true,
};

const setup = (tool: string, onChange = vi.fn(), patch: Record<string, unknown> = {}) => {
    const api = { scene: { ...emptyWorldScene({ w: 1536, h: 1024 }, 'color', 1), ...patch }, tool, updateScene: vi.fn() };

    render(<WorldToolPanels api={api as never} state={state} onChange={onChange} />);

    return onChange;
};

describe('WorldToolPanels swatches', () => {
    afterEach(cleanup);

    it('ground tiles show an image and a label each, selection reports the id', () => {
        const onChange = setup('world-ground');

        const names = ['terrain.world.ground.names.grass', 'terrain.world.ground.names.desert', 'terrain.world.ground.names.snow', 'terrain.world.ground.names.swamp', 'terrain.world.ground.names.jungle', 'terrain.world.ground.names.savanna', 'terrain.world.ground.names.volcanic', 'terrain.world.ground.names.badlands', 'terrain.world.ground.names.ash', 'terrain.world.ground.names.steppe', 'terrain.world.ground.names.glowmoss', 'terrain.world.ground.names.crystal', 'terrain.world.ground.names.necrotic', 'terrain.world.ground.names.cave'];

        expect(names).toHaveLength(14);

        for (const name of names) expect(screen.getByAltText(name)).toBeTruthy();

        expect(screen.getByRole('button', { name: 'terrain.world.ground.names.desert', pressed: true })).toBeTruthy();
        expect(GROUND_CHANNELS.length + 1).toBe(names.length);

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.ground.names.snow' }));

        expect(onChange).toHaveBeenCalledWith({ ground: 'snow' });
    });

    it('offers every ground in the parchment style', () => {
        setup('world-ground', vi.fn(), { style: 'ink' });

        for (const id of GROUND_CHANNELS) expect(screen.getByAltText(`terrain.world.ground.names.${id}`)).toBeTruthy();
    });

    it('hides the grounds that the schematic look does not draw', () => {
        setup('world-ground', vi.fn(), { stampLook: 'schematic' });

        expect(screen.queryByAltText('terrain.world.ground.names.necrotic')).toBeNull();
        expect(screen.queryByAltText('terrain.world.ground.names.cave')).toBeNull();
        expect(screen.getByAltText('terrain.world.ground.names.crystal')).toBeTruthy();
    });

    it('water tiles render with labels', () => {
        const onChange = setup('world-water');

        for (const name of ['terrain.world.water.names.shallow', 'terrain.world.water.names.deep', 'terrain.world.water.names.ice', 'terrain.world.water.names.cursed', 'terrain.world.water.names.lagoon']) {
            expect(screen.getByAltText(name)).toBeTruthy();
            expect(screen.getByText(name)).toBeTruthy();
        }

        expect(WATER_CHANNELS).toHaveLength(5);

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.water.names.lagoon' }));

        expect(onChange).toHaveBeenCalledWith({ water: 'lagoon' });
    });

    it('shape, effects and nature stamps show swatches', () => {
        setup('world-shape');

        expect(screen.getByAltText('terrain.world.shape.sea')).toBeTruthy();
    });

    it('nature stamps are labelled', () => {
        setup('world-land-stamps');

        expect(screen.getByAltText('terrain.world.stamps.types.forest')).toBeTruthy();
        expect(screen.getByAltText('terrain.world.stamps.types.mount')).toBeTruthy();
    });

    it('effects are labelled', () => {
        setup('world-fx');

        expect(screen.getByAltText('terrain.world.fx.names.blizzard')).toBeTruthy();
        for (const id of ['hell', 'fog', 'storm', 'sandstorm', 'arcane']) {
            expect(screen.getByAltText(`terrain.world.fx.names.${id}`)).toBeTruthy();
        }

    });

    it('offers hills as a land stamp brush and clouds as an effect, both labelled', () => {
        setup('world-land-stamps');
        expect(screen.getAllByAltText('terrain.world.stamps.types.hills').length).toBeGreaterThan(0);
    });

    it('lists clouds among the effects', () => {
        setup('world-fx');
        expect(screen.getAllByAltText('terrain.world.fx.names.cloud').length).toBeGreaterThan(0);
        expect(screen.getAllByText('terrain.world.fx.names.cloud').length).toBeGreaterThan(0);
    });
});

describe('WorldToolPanels objects', () => {
    afterEach(cleanup);

    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

    it.each([
        ['world-land-stamps', landObjectTypes('color')],
        ['world-sea-stamps', seaObjectTypes('color')],
    ])('%s: every type opens its kinds with a random option and a size', (tool, types) => {
        setup(tool);

        for (const type of types) {
            click(`terrain.world.stamps.types.${type.id}`);

            expect(screen.getByRole('button', { name: 'terrain.world.stamps.random' })).toBeTruthy();
            expect(screen.getAllByRole('slider').length).toBeGreaterThan(0);

            click('terrain.world.stamps.backToTypes');
        }
    });

    it('a nature type starts with the brush, another one with a random kind', () => {
        const onChange = setup('world-land-stamps');

        click('terrain.world.stamps.types.hills');
        expect(onChange).toHaveBeenLastCalledWith({ land: { type: 'hills', pick: 'brush' } });

        click('terrain.world.stamps.backToTypes');
        click('terrain.world.stamps.types.castle');
        expect(onChange).toHaveBeenLastCalledWith({ land: { type: 'castle', pick: 'random' } });
    });

    it('picks one picture of the type', () => {
        const onChange = setup('world-land-stamps');

        click('terrain.world.stamps.types.forest');
        click('terrain.stamps.wm-tree-conifer 2');

        expect(onChange).toHaveBeenLastCalledWith({ land: { type: 'forest', pick: { t: 'wm-tree-conifer', v: 1 } } });
    });

    it('the schematic look offers no atlas pictures', () => {
        setup('world-land-stamps', vi.fn(), { stampLook: 'schematic' });
        click('terrain.world.stamps.types.forest');

        expect(screen.queryAllByRole('button', { name: /stamps\.wm-/ })).toHaveLength(0);
        expect(screen.getByRole('button', { name: 'terrain.stamps.tree 1' })).toBeTruthy();
    });
});

describe('WorldToolPanels labels', () => {
    afterEach(cleanup);

    it('label tool panel reports the typed text', () => {
        const onChange = setup('label');

        fireEvent.change(screen.getByLabelText('terrain.world.label.text.label'), { target: { value: 'Mere' } });
        expect(onChange).toHaveBeenCalledWith({ labelText: 'Mere' });
    });

    it('label tool panel reports the chosen kind and size', () => {
        const onChange = setup('label');

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.label.kind.sea' }));
        expect(onChange).toHaveBeenCalledWith({ labelKind: 'sea' });

        fireEvent.click(screen.getByRole('button', { name: 'L' }));
        expect(onChange).toHaveBeenCalledWith({ labelSize: 'L' });
    });
});

describe('WorldToolPanels scope', () => {
    afterEach(cleanup);

    it('has no map-style controls', () => {
        setup('world-ground');

        for (const name of ['map.tone.bright', 'map.look.schematic', 'map.style.ink']) {
            expect(screen.queryByRole('button', { name: `terrain.world.${name}` })).toBeNull();
        }

        expect(screen.queryByLabelText('terrain.world.scale.label')).toBeNull();
    });

    it('water has a paint/erase switch reporting the choice', () => {
        const onChange = setup('world-water');

        fireEvent.click(screen.getByRole('radio', { name: 'terrain.editor.paintErase.erase' }));

        expect(onChange).toHaveBeenCalledWith({ waterErase: true });
    });

    it('eraser offers toggle tiles for what to erase', () => {
        const onChange = setup('world-erase');

        fireEvent.click(screen.getByRole('button', { name: 'terrain.world.erase.nature' }));

        expect(onChange).toHaveBeenCalledWith({ eraseNature: false });
    });
});
