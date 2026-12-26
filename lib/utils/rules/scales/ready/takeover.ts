import type { ReadyScaleId } from './ids';
import { TAKEN_OVER } from './switch';

import { ALL_META, type Metas } from '@/lib/utils/rules/systems/catalog';
import type { ScaleTakeover } from '@/lib/utils/rules/systems/meta';

export interface Takeover extends ScaleTakeover {
    /** The module the ready scale replaces */
    module: string;
    /** `section.item` of the stored rules whose `false` had it off */
    switchedBy?: string;
}

/** What the meta of a module says about the ready scale that replaces it, taken over or not */
export function takeoverOf(
    scale: ReadyScaleId,
    metas: Metas = ALL_META
): Takeover | undefined {
    const meta = metas.find((m) => m.scaleTakeover?.scale === scale);

    return (
        meta?.scaleTakeover && {
            ...meta.scaleTakeover,
            module: meta.module,
            switchedBy: meta.switchedBy,
        }
    );
}

/** The takeovers in force */
export const takenOver = (): Takeover[] =>
    TAKEN_OVER.flatMap((id) => takeoverOf(id) ?? []);
