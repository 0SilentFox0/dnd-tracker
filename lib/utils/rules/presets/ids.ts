export const RULE_PRESET_IDS = [
    'threeActions',
    'manaThreeActions',
    'darkRoad',
    'fightingSpirit',
    'windsMana',
] as const;

export type RulePresetId = (typeof RULE_PRESET_IDS)[number];
