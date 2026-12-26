'use client';

import type { ComponentProps } from 'react';
import dynamic from 'next/dynamic';

import { FxBoundary } from './BattleBoundaries';

import { CheckResultCard } from '@/components/battle/overlays/CheckResultCard';

const BattleFxLayer = dynamic(
    () => import('@/components/fx/BattleFxLayer').then((m) => m.BattleFxLayer),
    { ssr: false }
);

export function BattleFxStack({
    fx,
}: {
    fx: ComponentProps<typeof BattleFxLayer>['fx'];
}) {
    return (
        <>
            <FxBoundary>
                <CheckResultCard />
            </FxBoundary>
            <FxBoundary>
                <BattleFxLayer fx={fx} />
            </FxBoundary>
        </>
    );
}
