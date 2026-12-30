import { isDeepStrictEqual } from 'node:util';

import { conditionsSection } from './sections/conditions';
import { loreSection } from './sections/lore';
import { magicSection } from './sections/magic';
import { mechanicsSection } from './sections/mechanics';
import { scalesSection } from './sections/scales';
import { settingsSection } from './sections/settings';
import { systemSection } from './sections/system';
import type { BookSection } from './sections/types';

import 'server-only';
import type { Locale } from '@/lib/i18n/config';
import { formatText } from '@/lib/i18n/translate/text-ref';
import { getTranslator, type Translator } from '@/lib/i18n/translate/translator';
import { readsHiddenScale } from '@/lib/server/campaigns/rule-cards';
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { CampaignLore } from '@/types/campaign/lore';
import type { BookSectionView } from '@/types/rule-book';

/** The order of the page */
const BOOK_SECTIONS: readonly BookSection[] = [
    systemSection,
    mechanicsSection,
    scalesSection,
    conditionsSection,
    magicSection,
    settingsSection,
];

const hiddenScales = (rules: Ruleset) =>
    rules.scales.list.filter((s) => s.visibleTo === 'dm').map((s) => s.id);

/** Read from the whole rules, as `secretiveNames` is: only whether a part was veiled */
function veiledMagicOf(full: Ruleset, shown: Ruleset) {
    const { payment, scale, mana, roll } = full.magicLayers;

    const cut = shown.magicLayers;

    return {
        scale:
            payment === 'scale' && hiddenScales(full).includes(scale?.id ?? ''),
        max: !isDeepStrictEqual(mana.max, cut.mana.max),
        bonus: !isDeepStrictEqual(roll?.bonus, cut.roll?.bonus),
    };
}

/** Names of the listed mechanics whose details are the DM's */
const secretiveNames = (t: Translator, rules: Ruleset): string[] =>
    rules.customMechanics.list
        .filter(
            (m) =>
                m.enabled &&
                m.inBook !== false &&
                readsHiddenScale(m, rules)
        )
        .map((m) => formatText(t, mechanicLabel(m)));

export async function buildRuleBook(
    stored: unknown,
    locale: Locale,
    lore?: CampaignLore,
    viewer: { dm: boolean } = { dm: false }
): Promise<BookSectionView[]> {
    const full = parseRules(stored);

    const t = await getTranslator(locale);

    const rules = stripPlayerHiddenRules(full);

    const ctx = {
        t,
        rules,
        viewer,
        secretive: secretiveNames(t, full),
        veiledMagic: veiledMagicOf(full, rules),
    };

    const world = lore && loreSection(t, lore);

    return [
        ...(world ? [world] : []),
        ...BOOK_SECTIONS.flatMap((section) => section(ctx) ?? []),
    ];
}
