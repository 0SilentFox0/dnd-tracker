import type { Effect } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

type EmitLightEffect = Extract<Effect, { kind: 'emitLight' }>;

export const describeEmitLight = (e: EmitLightEffect): Segment[] => [
    seg('summary.effects.emitLight', { bright: e.bright, dim: e.dim }),
];
