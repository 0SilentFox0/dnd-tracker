import { fortuneMax, readCharacteristics } from './characteristics/keys';

import { compactResources } from '@/lib/utils/battle/kit';
import type { CharacterResources } from '@/types/characters/state';

export const onSession = (
    r: CharacterResources,
    characteristics: unknown
): CharacterResources =>
    compactResources({
        ...r,
        fortune: fortuneMax(readCharacteristics({ characteristics })),
        sessionUsed: undefined,
    });
