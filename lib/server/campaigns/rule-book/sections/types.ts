import type { Translator } from '@/lib/i18n/translate/translator';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BookSectionId, BookSectionView, RuleCard } from '@/types/rule-book';
import type { RuleText } from '@/types/rules-share';

export type BookSectionContext = {
    t: Translator;
    /** Already cut to what a player may read */
    rules: Ruleset;
    secretive: readonly string[];
    /** Parts of the spell payment that come from a DM-only scale */
    veiledMagic: { scale: boolean; max: boolean; bonus: boolean };
};

export type BookSection = (ctx: BookSectionContext) => BookSectionView | null;

export const sectionOf = (
    t: Translator,
    id: BookSectionId,
    cards: RuleCard[]
): BookSectionView | null =>
    cards.length > 0
        ? { id, title: t(`ruleBook.sections.${id}`), kind: 'cards', cards }
        : null;

export function linesCard({ title, lines, note }: RuleText): RuleCard {
    const [gist = '', ...steps] = note ? [...lines, note] : lines;

    return { title, gist, ...(steps.length > 0 && { steps }) };
}
