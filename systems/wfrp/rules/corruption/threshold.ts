import { bonus } from '../characteristics/derive';
import type { Characteristics } from '../characteristics/keys';
import { hasTalentIn } from '../traits/talents';

import type { Ability } from '@/types/abilities';

/** Untainted Soul doubles what a hero bears before a mutation test; `c` is folded */
export const corruptionThreshold = (
    c: Characteristics,
    abilities?: readonly Pick<Ability, 'trigger' | 'effects'>[]
) =>
    (bonus(c, 't') + bonus(c, 'wp')) *
    (hasTalentIn(abilities, 'pureSoul') ? 2 : 1);
