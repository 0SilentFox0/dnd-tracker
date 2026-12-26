import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

type MovementModeEffect = Extract<Effect, { kind: 'movementMode' }>;

export const describeMovementMode = (e: MovementModeEffect): Segment[] => [
    e.feet === undefined
        ? seg(`summary.effects.movementMode.${e.mode}`)
        : seg(`summary.effects.movementModeFeet.${e.mode}`, { feet: e.feet }),
];
