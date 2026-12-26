// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EditorBuildHud } from '../EditorBuildHud';
import type { EditorHud, EditorPage } from '../types';

import type { WorldMapDetail } from '@/types/campaign/world';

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

const MAP_1 = {
    map: { id: 'm1', parentMapId: null },
    markers: [{ id: 'k1', mapId: 'm1', kind: 'point', name: 'Gate' }],
} as unknown as WorldMapDetail;

const MAP_2 = {
    map: { id: 'm2', parentMapId: null },
    markers: [],
} as unknown as WorldMapDetail;

function Editor() {
    const [d, setD] = useState(MAP_1);

    const [marker, setMarker] = useState<string | null>('other');

    const [enemy, setEnemy] = useState<{ id: string }>();

    const page = {
        isDesktop: true,
        travelPanel: { open: false, set: vi.fn() },
        editor: {
            tools: { drawing: { tool: 'select' } },
            data: { maps: { data: [] } },
            layers: { items: [], visibility: { hidden: new Set() } },
            handlers: { onMarkerClick: setMarker },
            actions: { focusMarker: vi.fn(), openMap: vi.fn() },
            enemy: { selected: enemy },
            selected: {
                id: marker,
                close: () => {
                    setMarker(null);
                    setEnemy(undefined);
                },
            },
            view: { fullscreen: { exit: vi.fn() } },
            dialogs: { tree: { set: vi.fn() } },
        },
    } as unknown as EditorPage;

    return (
        <>
            <output>{marker ?? 'nothing selected'}</output>
            <button onClick={() => setMarker('k1')}>marker</button>
            <button onClick={() => setEnemy({ id: 'e1' })}>enemy</button>
            <button onClick={() => setD(MAP_2)}>map 2</button>
            <button onClick={() => setD(MAP_1)}>map 1</button>
            <EditorBuildHud
                page={page}
                d={d}
                hud={
                    {
                        listsShown: false,
                        lists: { tree: { set: vi.fn() } },
                    } as unknown as EditorHud
                }
            />
        </>
    );
}

const press = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));

const addPicture = () => press('world.journey.addPicture: Gate');

afterEach(cleanup);

describe('EditorBuildHud', () => {
    it('"Add a picture" opens the page of that location, the selection closes', () => {
        render(<Editor />);

        expect(screen.queryByText('page:k1')).toBeNull();

        addPicture();

        expect(screen.getByText('nothing selected')).toBeInTheDocument();

        press('page:k1');

        expect(screen.queryByText('page:k1')).toBeNull();
    });

    it.each(['marker', 'enemy'])(
        'the page gives way to a selected %s, which has a page of its own',
        (pin) => {
            render(<Editor />);
            press('enemy');
            addPicture();

            expect(screen.getByText('page:k1')).toBeInTheDocument();

            press(pin);

            expect(screen.queryByText('page:k1')).toBeNull();
        }
    );

    it('the page does not open by itself on the way back from another map', () => {
        render(<Editor />);
        addPicture();
        press('map 2');
        press('map 1');

        expect(screen.queryByText('page:k1')).toBeNull();
    });
});
