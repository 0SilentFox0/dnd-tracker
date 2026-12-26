import type { RulesSection } from '@/lib/utils/rules/sections';

/** The "Modules" card: a page of the builder with no rules of its own */
export const MODULES_KEY = 'modules';

export const MODULES_SECTION: RulesSection = {
    owner: 'core',
    group: 'modules',
    mechanic: false,
    items: {},
};
