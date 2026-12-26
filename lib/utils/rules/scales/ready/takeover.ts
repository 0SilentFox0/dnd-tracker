import { READY_SCALES, type ScaleTakeover } from './catalog';
import { READY_SCALE_IDS, type ReadyScaleId } from './ids';

export interface Takeover extends ScaleTakeover {
    scale: ReadyScaleId;
}

export function takeoverOf(scale: ReadyScaleId): Takeover | undefined {
    const { takeover } = READY_SCALES[scale];

    return takeover && { ...takeover, scale };
}

export const takenOver = (): Takeover[] =>
    READY_SCALE_IDS.flatMap((id) => takeoverOf(id) ?? []);
