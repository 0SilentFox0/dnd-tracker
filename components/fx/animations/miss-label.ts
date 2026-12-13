import type { BadgeLook } from '@/components/fx/runtime/badge';
import { risingBadge } from '@/components/fx/runtime/badge';
import type { FxPoint } from '@/components/fx/runtime/geometry';
import { progress, type Stage } from '@/components/fx/runtime/stage';

const MISS_BADGE: BadgeLook = {
    top: '#3a3f47',
    bottom: '#1d2025',
    rim: '#aab2bc',
    ink: '#eef1f4',
};

export const MISS_LABEL_MS = 1100;

export const showMissLabel = (stage: Stage, at: FxPoint, text: string) =>
    progress(stage, MISS_LABEL_MS, (g, k) =>
        risingBadge(g, at.x, at.y - 34, k, text, MISS_BADGE, 22)
    );
