import 'server-only';
import type { Translator } from '@/lib/i18n/translate/translator';
import { loreForPlayers } from '@/lib/server/campaigns/lore/store';
import type { CampaignLore } from '@/types/campaign/lore';
import type { BookSectionView } from '@/types/rule-book';

export function loreSection(
    t: Translator,
    lore: CampaignLore
): BookSectionView | null {
    const chapters = loreForPlayers(lore, t);

    return chapters.length > 0
        ? {
              id: 'lore',
              title: t('ruleBook.sections.lore'),
              kind: 'lore',
              chapters,
          }
        : null;
}
