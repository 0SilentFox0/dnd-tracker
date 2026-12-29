// Core kit for systems, rules sections and their readers.
export { ContentError } from '@/lib/utils/api/content-error';
export { durationRef } from '@/lib/utils/duration/format';
export { SECTION_DEFAULTS } from '@/lib/utils/rules/defaults';
export { sectionItems } from '@/lib/utils/rules/section-items';
export { CRITICALS_ORDER_MESSAGE, INITIATIVE_ORDER_MESSAGE } from '@/lib/utils/rules/section-shapes';
export type { RulesSection, SectionBook } from '@/lib/utils/rules/sections';
export { itemsFromShape,RulesMergeError } from '@/lib/utils/rules/sections';
