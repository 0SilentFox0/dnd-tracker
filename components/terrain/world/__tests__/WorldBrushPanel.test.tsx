// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorldBrushPanel } from '../WorldBrushPanel';

import type { TerrainEditorApi, WorldBrushState } from '@/lib/hooks/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

enableRealIntl();

afterEach(cleanup);

const render = async (brush: WorldBrushState['brush'] = 'land') => {
    const onChange = vi.fn();

    const updateScene = vi.fn();

    const api = {
        scene: emptyWorldScene({ w: 1536, h: 1536 }, 'color', 1),
        tool: 'world-brush',
        updateScene,
    } as unknown as TerrainEditorApi;

    await renderWithIntl(
        <WorldBrushPanel state={{ brush, erase: false, size: 30, density: 0.7 }} onChange={onChange} api={api} />,
        { locale: 'en', namespaces: ['common', 'terrain'] }
    );

    return { onChange, updateScene };
};

describe('WorldBrushPanel', () => {
    it('selects a brush by name', async () => {
        const { onChange } = await render();

        fireEvent.click(screen.getByRole('button', { name: 'Forest' }));

        expect(onChange).toHaveBeenCalledWith({ brush: 'forest' });
    });

    it('hides density for land and sea only', async () => {
        await render('sea');

        expect(screen.queryByText('Density')).toBeNull();

        cleanup();

        await render('forest');

        expect(screen.getByText('Density')).toBeInTheDocument();
    });

    it('switches the map style through updateScene', async () => {
        const { updateScene } = await render();

        fireEvent.click(screen.getByRole('button', { name: 'Parchment' }));

        expect(updateScene).toHaveBeenCalledWith({ style: 'ink' });
    });
});
