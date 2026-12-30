import { payingScale } from './paying-scale';

import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { LogLine } from '@/types/text';

/** The campaign's own name of what it pays with; nothing where the built-in word stands */
export function reserveNameOf(
    rules: Pick<Ruleset, 'magicLayers' | 'scales'>
): LogLine | undefined {
    const { payment, mana } = rules.magicLayers;

    if (payment === 'mana') return mana.name || undefined;

    const paying = payment === 'scale' ? payingScale(rules) : undefined;

    return paying && scaleLabel(paying.scale);
}
