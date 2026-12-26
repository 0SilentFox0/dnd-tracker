'use client';

import { WorldFog } from '../WorldFog';
import { CardSlot } from './CardSlot';
import { MapBaseLayer } from './MapBaseLayer';
import { MapTopLayer } from './MapTopLayer';
import type { WorldMapViewProps } from './types';
import { buildVertexEdit } from './vertex-edit';
import { useWorldMapLayout } from './WorldMapContext';

import type { useWorldMapGestures } from '@/lib/hooks/world';
import type { WorldMarker, WorldViewLayer } from '@/types/campaign/world';

type SceneProps = Omit<WorldMapViewProps, 'detail' | 'edit' | 'slots'> &
    NonNullable<WorldMapViewProps['edit']> &
    NonNullable<WorldMapViewProps['slots']>;

interface MapSceneProps {
    props: SceneProps;
    state: {
        still: boolean;
        visibleMarkers: WorldMarker[];
        shownMarkers: WorldMarker[];
        vertex: ReturnType<typeof buildVertexEdit>;
        editingLayer?: WorldViewLayer;
        gestures: ReturnType<typeof useWorldMapGestures>;
    };
}

export function MapScene({ props, state }: MapSceneProps) {
    const { box, crop, zoom, offset } = useWorldMapLayout();

    const { fog, layers, handlers = {}, selectedId, draft, card } = props;

    const { gestures, editingLayer } = state;

    return (
        <>
            <MapBaseLayer
                layers={layers}
                zones={{
                    markers: state.shownMarkers,
                    selectedId,
                    draft,
                    cursor: gestures.cursor,
                }}
                vertex={state.vertex}
            />
            {fog ? (
                <WorldFog
                    shapes={fog.shapes}
                    radius={fog.radius}
                    box={box}
                    crop={crop}
                    zoom={zoom}
                    offset={offset}
                    still={state.still}
                />
            ) : null}
            <MapTopLayer
                pins={{
                    markers: state.visibleMarkers,
                    selectedId,
                    hoveredZone: gestures.hoveredZone,
                    fogless: !fog,
                    drag: gestures.drag,
                    capture: gestures.pinCapture,
                    handlers,
                }}
                units={props.units ?? {}}
                trails={props.trails}
                layerEdit={
                    editingLayer && layers?.edit
                        ? {
                              layer: editingLayer,
                              onRectChange: layers.edit.onRectChange,
                          }
                        : undefined
                }
                overlay={props.overlay}
            />
            {card ? <CardSlot card={card} /> : null}
        </>
    );
}
