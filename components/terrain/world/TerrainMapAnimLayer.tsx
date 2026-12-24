'use client';

import { AnimatedWaterLayer } from './AnimatedWaterLayer';
import { WorldAnimLayer } from './WorldAnimLayer';

import { SettlementAnimLayer } from '@/components/terrain/location/SettlementAnimLayer';
import { useWorldAnimMask } from '@/lib/hooks/terrain';

interface Props {
    animUrl: string | null | undefined;
    width: number;
    height: number;
}

export function TerrainMapAnimLayer({ animUrl, width, height }: Props) {
    const mask = useWorldAnimMask(animUrl);

    if (!animUrl || !mask) return null;

    // a renderer takes the WebGL context of its canvas along, so another size needs another canvas
    const size = `${width}x${height}`;

    if (mask.format.kind === 'legacy') return <AnimatedWaterLayer key={size} mask={mask} width={width} height={height} />;

    if (mask.format.kind === 'settlement') return <SettlementAnimLayer mask={mask} width={width} height={height} />;

    return (
        <WorldAnimLayer
            key={size}
            mask={mask}
            style={mask.format.style}
            width={width}
            height={height}
        />
    );
}
