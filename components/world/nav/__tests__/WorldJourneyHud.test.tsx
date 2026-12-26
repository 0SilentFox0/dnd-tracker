// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorldJourneyHud } from '../WorldJourneyHud';

import type { WorldMarker } from '@/types/campaign/world';

const marker = (
    id: string,
    fields: Partial<WorldMarker> = {}
): WorldMarker => ({
    id,
    mapId: 'root',
    kind: 'point',
    x: 0.5,
    y: 0.5,
    polygon: null,
    name: id,
    icon: null,
    color: null,
    dmNote: null,
    description: null,
    alwaysVisible: false,
    sortOrder: 0,
    childMapId: null,
    layerId: null,
    labelMode: null,
    fillOpacity: null,
    ...fields,
});

afterEach(cleanup);

describe('WorldJourneyHud', () => {
    it('opens known children and focuses a visible marker whose child is still unknown', () => {
        const actions = {
            pickMarker: vi.fn(),
            openMap: vi.fn(),
            openTree: vi.fn(),
        };

        render(
            <WorldJourneyHud
                places={{
                    markers: [
                        marker('Castle', { childMapId: 'child' }),
                        marker('Gate', { childMapId: 'unknown' }),
                        marker('Hidden trail', { layerId: 'hidden' }),
                    ],
                    maps: [
                        {
                            id: 'child',
                            name: 'Courtyard',
                            parentMarkerId: 'Castle',
                            parentMapId: 'root',
                            imageUrl: '/map.jpg',
                            width: 300,
                            height: 300,
                        },
                    ],
                    hidden: new Set(['hidden']),
                }}
                actions={actions}
            />
        );

        expect(
            screen.queryByRole('button', { name: 'Hidden trail' })
        ).toBeNull();
        fireEvent.click(
            screen.getByRole('button', {
                name: 'world.bubble.openMap: Courtyard',
            })
        );
        fireEvent.click(screen.getByRole('button', { name: 'Gate' }));

        expect(actions.openMap).toHaveBeenCalledExactlyOnceWith('child');
        expect(actions.pickMarker).toHaveBeenCalledExactlyOnceWith('Gate');
    });

    it('lets the viewer open the map tree from the empty panel', () => {
        const openTree = vi.fn();

        render(
            <WorldJourneyHud
                places={{ markers: [], maps: [], hidden: new Set() }}
                actions={{ pickMarker: vi.fn(), openMap: vi.fn(), openTree }}
            />
        );

        expect(screen.getByText('world.journey.empty')).toBeVisible();
        fireEvent.click(
            screen.getByRole('button', { name: 'world.tree.toggle' })
        );
        expect(openTree).toHaveBeenCalledOnce();
    });

    it('starts with a row back to the parent map on a nested map', () => {
        const openMap = vi.fn();

        render(
            <WorldJourneyHud
                places={{
                    markers: [marker('Gate')],
                    maps: [],
                    hidden: new Set(),
                    parent: {
                        id: 'root',
                        name: 'Ashan',
                        parentMarkerId: null,
                        parentMapId: null,
                        imageUrl: '/m.jpg',
                        width: 1,
                        height: 1,
                    },
                }}
                actions={{ pickMarker: vi.fn(), openMap, openTree: vi.fn() }}
            />
        );

        expect(screen.getAllByText('world.journey.parentMap')[0]).toBeVisible();

        fireEvent.click(screen.getAllByRole('button', { name: /Ashan/ })[0]);

        expect(openMap).toHaveBeenCalledExactlyOnceWith('root');
    });

    it('shows no parent row without a parent', () => {
        render(
            <WorldJourneyHud
                places={{ markers: [marker('Gate')], maps: [], hidden: new Set() }}
                actions={{ pickMarker: vi.fn(), openMap: vi.fn(), openTree: vi.fn() }}
            />
        );

        expect(screen.queryByText('world.journey.parentMap')).toBeNull();
    });

    it('the search picks a visible place and closes', async () => {
        const pickMarker = vi.fn();

        render(
            <WorldJourneyHud
                places={{ markers: [marker('Gate')], maps: [], hidden: new Set() }}
                actions={{ pickMarker, openMap: vi.fn(), openTree: vi.fn() }}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'world.search.label' }));

        const dialog = await screen.findByRole('dialog');

        fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'Gat' } });
        fireEvent.click(within(dialog).getByRole('button', { name: /Gate/ }));

        expect(pickMarker).toHaveBeenCalledExactlyOnceWith('Gate');
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('a place picked in the sheet closes it', async () => {
        const pickMarker = vi.fn();

        render(
            <WorldJourneyHud
                places={{ markers: [marker('Gate')], maps: [], hidden: new Set() }}
                actions={{ pickMarker, openMap: vi.fn(), openTree: vi.fn() }}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'world.journey.title' }));

        const dialog = await screen.findByRole('dialog');

        fireEvent.click(within(dialog).getByRole('button', { name: 'Gate' }));

        expect(pickMarker).toHaveBeenCalledExactlyOnceWith('Gate');
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
});
