// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorBuildHud } from '../EditorBuildHud';
import type { EditorPage } from '../types';

import type { WorldMapDetail } from '@/types/world';

vi.mock('@/components/world/editor/DmLocationPage', () => ({
    DmLocationPage: ({
        marker,
        onOpenChange,
    }: {
        marker: { id: string };
        onOpenChange(open: boolean): void;
    }) => (
        <button type="button" onClick={() => onOpenChange(false)}>
            page:{marker.id}
        </button>
    ),
}));

const close = vi.fn();

const page = {
    isDesktop: true,
    travelPanel: { open: false, set: vi.fn() },
    editor: {
        tools: { drawing: { tool: 'select' } },
        data: { maps: { data: [] } },
        layers: { items: [], visibility: { hidden: new Set() } },
        handlers: { onMarkerClick: vi.fn() },
        actions: { focusMarker: vi.fn(), openMap: vi.fn() },
        selected: { id: 'other', close },
        view: { fullscreen: { exit: vi.fn() } },
        dialogs: { tree: { set: vi.fn() } },
    },
} as unknown as EditorPage;

const d = {
    map: { id: 'm1', parentMapId: null },
    markers: [{ id: 'k1', mapId: 'm1', kind: 'point', name: 'Gate' }],
} as unknown as WorldMapDetail;

afterEach(cleanup);

describe('EditorBuildHud', () => {
    it('"Add a picture" opens the page of that location, the selection closes', () => {
        render(<EditorBuildHud page={page} d={d} />);

        expect(screen.queryByText('page:k1')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'world.journey.addPicture: Gate',
            })
        );

        expect(close).toHaveBeenCalledOnce();

        fireEvent.click(screen.getByText('page:k1'));

        expect(screen.queryByText('page:k1')).toBeNull();
    });
});
