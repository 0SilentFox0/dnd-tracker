import type { AbilityKey } from '@/lib/constants/abilities';
import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import type { ActiveEffect } from '@/types/battle';
import type { LogLine, TextRef } from '@/types/text';

export const abilityRef = (key: AbilityKey): TextRef =>
    dynamicTextRef(`gameTerms.abilities.${key}.label`);

/** Engine-made effects carry a translatable `label`; the rest show their content `name`. */
export const effectName = (
    effect: Pick<ActiveEffect, 'name' | 'label'>
): LogLine => effect.label ?? effect.name;
