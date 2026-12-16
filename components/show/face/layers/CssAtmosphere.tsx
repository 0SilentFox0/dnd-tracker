'use client';

import { CSS_OPACITY, type EffectLayer } from './effect-map';

import { useFlashSchedule } from '@/components/fx/slide-fx/use-flash-schedule';
import { layerZone, zoneClipPath } from '@/lib/utils/show/layers/zones';

function clipOf(layer: EffectLayer) {
    const zone = layerZone(layer);

    return zone ? zoneClipPath(zone) : undefined;
}

export function DarknessLayer({ layer }: { layer: EffectLayer }) {
    return (
        <div
            data-layer-id={layer.id}
            className="show-fx-darkness pointer-events-none absolute inset-0"
            style={{
                opacity: CSS_OPACITY[layer.intensity],
                clipPath: clipOf(layer),
            }}
        />
    );
}

export function StaticTone({ layer }: { layer: EffectLayer }) {
    if (layer.kind !== 'fog' && layer.kind !== 'smoke') return null;

    return (
        <div
            data-layer-id={layer.id}
            className={`show-fx-tone--${layer.kind} pointer-events-none absolute inset-0`}
            style={{
                opacity: CSS_OPACITY[layer.intensity],
                clipPath: clipOf(layer),
            }}
        />
    );
}

export function LightningFlash({ intensity }: { intensity: 1 | 2 | 3 }) {
    const count = useFlashSchedule(true);

    if (count === 0) return null;

    return (
        <div
            key={count}
            className="show-fx-flash motion-lightning pointer-events-none absolute inset-0"
            style={
                { '--flash-peak': CSS_OPACITY[intensity] } as React.CSSProperties
            }
        />
    );
}
