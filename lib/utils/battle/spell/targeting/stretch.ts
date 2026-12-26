import { extendedRangeFeet } from '@/lib/utils/battle/spell/numbers/attack-type';
import type { CastExtension } from '@/lib/utils/rules/systems/types';
import type { CastTargeting } from '@/lib/utils/spells/model/schema';

/** Range and size of a spell under a declared extension; the aim of the client and the check of the server read the same one */
export function stretchTargeting(
    targeting: CastTargeting,
    ext: CastExtension | undefined
): CastTargeting {
    if (!ext) return targeting;

    const withRange =
        ((ext.rangeMul ?? 1) > 1 || (ext.rangeAddFt ?? 0) > 0) &&
        'range' in targeting &&
        typeof targeting.range === 'number'
            ? { ...targeting, range: extendedRangeFeet(targeting.range, ext) }
            : targeting;

    return withRange.kind === 'template' && (ext.areaMul ?? 1) > 1
        ? { ...withRange, size: withRange.size * (ext.areaMul ?? 1) }
        : withRange;
}
