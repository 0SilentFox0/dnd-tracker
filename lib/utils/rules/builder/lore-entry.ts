import type { RulesSection } from '@/lib/utils/rules/sections';

/** World lore: an item of the "World" group whose data is not part of the rules */
export const LORE_KEY = 'lore';

export const LORE_SECTION: RulesSection = {
    owner: 'core',
    group: 'world',
    mechanic: false,
    items: {},
};
