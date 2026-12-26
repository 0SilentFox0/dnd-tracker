/** Kinds of hero the core has names and random-hero tables for; a system picks its archetypes from them (`identity.archetypes`) */
export const HERO_KINDS = [
    'warrior',
    'paladin',
    'ranger',
    'rogue',
    'mage',
] as const;

export type HeroKind = (typeof HERO_KINDS)[number];
