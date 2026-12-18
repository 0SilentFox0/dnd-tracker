'use client';

import { AnimatedWaterLayer } from './AnimatedWaterLayer';
import { WorldAnimLayer } from './WorldAnimLayer';

import { useWorldAnimMask } from '@/lib/hooks/terrain';

interface Props {
    animUrl: string | null | undefined;
    width: number;
    height: number;
}

export function TerrainMapAnimLayer({ animUrl, width, height }: Props) {
    const mask = useWorldAnimMask(animUrl);

    if (!animUrl || !mask) return null;

    if (mask.format === 'legacy') return <AnimatedWaterLayer animUrl={animUrl} width={width} height={height} />;

    return (
        <WorldAnimLayer
            mask={mask}
            style={mask.format === 'world-ink' ? 'ink' : 'color'}
            width={width}
            height={height}
        />
    );
}
