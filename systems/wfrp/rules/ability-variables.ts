import { bonus, value } from './characteristics/derive';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
} from './characteristics/constants';
import { rawParticipantChars } from './combat/participant';

import type { AbilityVariables } from '@/lib/utils/battle/kit';

const BONUS_NAMES: Record<CharacteristicKey, string> = {
    ws: 'wsb',
    bs: 'bsb',
    s: 'sb',
    t: 'tb',
    i: 'ib',
    ag: 'agb',
    dex: 'dexb',
    int: 'intb',
    wp: 'wpb',
    fel: 'fb',
};

export const WFRP_ABILITY_VARIABLES: AbilityVariables = Object.fromEntries(
    CHARACTERISTIC_KEYS.flatMap((key) => [
        [key, (p) => value(rawParticipantChars(p), key)],
        [BONUS_NAMES[key], (p) => bonus(rawParticipantChars(p), key)],
    ])
);
