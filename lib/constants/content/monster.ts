export const MONSTER_SENSE_KEYS = [
    'darkvision',
    'blindsight',
    'tremorsense',
    'truesight',
] as const;
export const MONSTER_SIZES = [
    'tiny',
    'small',
    'medium',
    'large',
    'huge',
    'gargantuan',
] as const;
export type CreatureSize = (typeof MONSTER_SIZES)[number];
export const MONSTER_CREATURE_TYPES = [
    'aberration',
    'beast',
    'celestial',
    'construct',
    'dragon',
    'elemental',
    'fey',
    'fiend',
    'giant',
    'humanoid',
    'monstrosity',
    'ooze',
    'plant',
    'undead',
] as const;
