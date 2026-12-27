import type { Translator } from '@/lib/i18n/translate/translator';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BookSectionView } from '@/types/rules-share';

export type BookSection = (ctx: {
    t: Translator;
    /** Already cut to what a player may read */
    rules: Ruleset;
    secretive: readonly string[];
}) => BookSectionView | null;

export const sectionOf = (
    t: Translator,
    id: string,
    entries: BookSectionView['entries']
): BookSectionView | null =>
    entries.length > 0
        ? { id, title: t(`ruleBook.sections.${id}`), entries }
        : null;
