import { ARCHETYPE_CLASS_UK } from './archetype-class.uk';

import type { HeroKind } from '@/lib/constants/characters/hero-kinds';
import type { Locale } from '@/lib/i18n/config';

const ARCHETYPE_CLASS_EN: Record<HeroKind, string> = {
    warrior: 'Warrior',
    paladin: 'Paladin',
    ranger: 'Ranger',
    rogue: 'Rogue',
    mage: 'Mage',
};

export const archetypeClasses = (
    locale: Locale
): Record<HeroKind, string> =>
    locale === 'en' ? ARCHETYPE_CLASS_EN : ARCHETYPE_CLASS_UK;
