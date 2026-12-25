import type { WfrpRulesRef } from '../extensions';
import { value } from './derive';
import { foldCharacteristics } from './fold';
import { CHARACTERISTIC_KEYS, readCharacteristics } from './keys';

import { textRef } from '@/lib/utils/battle/kit';
import type { StatProfile } from '@/lib/utils/rules/systems/types';

/** About one characteristic in eight of the shipped creatures */
const HIGH_CHARACTERISTIC = 50;

export function wfrpStatProfile(
    row: { characteristics?: unknown },
    rules?: WfrpRulesRef
): StatProfile {
    const c = foldCharacteristics(readCharacteristics(row), rules);

    return {
        scores: CHARACTERISTIC_KEYS.map((key) => ({
            key,
            label: textRef(`gameTerms.characteristics.${key}.label`),
            short: textRef(`gameTerms.characteristics.${key}.short`),
            value: value(c, key),
            high: value(c, key) >= HIGH_CHARACTERISTIC,
        })),
        move: { label: textRef('gameTerms.stats.move'), value: c.move },
    };
}
