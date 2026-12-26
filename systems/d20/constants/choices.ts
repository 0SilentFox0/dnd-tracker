import { D20_META } from '@/systems/d20/meta';

export const CHOICE_KINDS = [
    'option',
    'feat',
    'skill',
    'expertise',
    'abilityScore',
    'spell',
] as const;

export const FEAT_TYPES = D20_META.vocab.featTypes.map((t) => t.id);

export const CHOICE_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const CHOICE_LIMITS = {
    choices: 20,
    options: 40,
    picks: 30,
    count: 30,
    points: 4,
    max: 30,
    requires: 10,
    optionSpells: 10,
    description: 4000,
    lists: 20,
    listLength: 40,
    characterFeats: 30,
    grantUses: 20,
    kitItems: 12,
    kitGold: 10000,
    kitQuantity: 20,
} as const;
