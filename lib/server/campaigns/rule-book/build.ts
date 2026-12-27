import { isDeepStrictEqual } from 'node:util';

import { conditionsSection } from './sections/conditions';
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
import { mechanicLabel } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { BookSectionView } from '@/types/rules-share';

/** The order of the page */
export const BOOK_SECTIONS: readonly BookSection[] = [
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
function secretiveNames(t: Translator, rules: Ruleset): string[] {
    const hidden = hiddenScales(rules);

    return rules.customMechanics.list
        .filter((m) => {
            if (!m.enabled || m.inBook === false) return false;

            const used = scaleIdsOf(m.ability);

            return hidden.some((id) => used.has(id));
        })
        .map((m) => formatText(t, mechanicLabel(m)));
}

export async function buildRuleBook(
    stored: unknown,
    locale: Locale
): Promise<BookSectionView[]> {
    const full = parseRules(stored);

    const t = await getTranslator(locale);

    const rules = stripPlayerHiddenRules(full);

    const ctx = {
        t,
        rules,
        secretive: secretiveNames(t, full),
        veiledMagic: veiledMagicOf(full, rules),
    };

    return BOOK_SECTIONS.flatMap((section) => section(ctx) ?? []);
}
