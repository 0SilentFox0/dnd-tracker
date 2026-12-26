'use client';

import Image from 'next/image';

import { WorldLayerImages } from '../WorldLayerImages';
import { WorldZones } from '../WorldZones';
import { ZoneVertexHandles } from '../ZoneVertexHandles';
import { MAX_SIZES_ZOOM } from './constants';
import { useWorldMapLayout } from './WorldMapContext';

import { TerrainMapAnimLayer } from '@/components/terrain/world/anim/TerrainMapAnimLayer';
import { toMediaUrl } from '@/lib/utils/common/image-url';
import type {
    MapPoint,
    Polygon,
    WorldMarker,
    WorldViewLayer,
} from '@/types/campaign/world';

interface MapBaseLayerProps {
    layers?: { items: WorldViewLayer[]; hidden: ReadonlySet<string> };
    zones: {
        markers: WorldMarker[];
        selectedId?: string | null;
        draft?: MapPoint[];
        cursor: MapPoint | null;
    };
    vertex?: {
        zone: WorldMarker & { polygon: Polygon };
        skip?: Polygon | null;
        onPreview(polygon: Polygon | null): void;
        onChange(markerId: string, polygon: Polygon): void;
    };
}

export function MapBaseLayer({ layers, zones, vertex }: MapBaseLayerProps) {
    const { map, box, zoom, sizes, layerStyle, tool, snappedAt } =
        useWorldMapLayout();

    const { draft } = zones;

    return (
        <div className="absolute inset-0" style={layerStyle}>
            <Image
                src={toMediaUrl(map.imageUrl)}
                alt={map.name}
                fill
                draggable={false}
                sizes={sizes}
                className="pointer-events-none object-fill select-none"
            />
            <TerrainMapAnimLayer
                animUrl={map.animUrl}
                width={map.width}
                height={map.height}
            />
            {layers ? (
                <WorldLayerImages
                    layers={layers.items}
                    hidden={layers.hidden}
                    width={Math.round(
                        box.width * Math.min(zoom, MAX_SIZES_ZOOM)
                    )}
                />
            ) : null}
            <WorldZones
                markers={zones.markers}
                selectedId={zones.selectedId}
                draft={draft}
                cursor={tool === 'zone' ? zones.cursor : null}
                showEdges={tool === 'zone'}
                interactive={tool === 'select' || tool === 'move'}
            />
            {vertex ? (
                <ZoneVertexHandles
                    markerId={vertex.zone.id}
                    polygon={vertex.zone.polygon}
                    zoom={zoom}
                    pointAt={(x, y, alt) => snappedAt(x, y, alt, vertex.skip)}
                    onPreview={(polygon) => vertex.onPreview(polygon)}
                    onChange={vertex.onChange}
                />
            ) : null}
            {draft?.map((p, i) => (
                <span
                    key={i}
                    className="atlas-draft-dot"
                    data-closable={i === 0 && draft.length >= 3}
                    style={{
                        left: `${p.x * 100}%`,
                        top: `${p.y * 100}%`,
                        transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    }}
                />
            ))}
        </div>
    );
}
