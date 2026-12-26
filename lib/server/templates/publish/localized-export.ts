import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Locale } from '@/lib/i18n/config';
import {
    getTranslator,
    type Translator,
} from '@/lib/i18n/translate/translator';
import { ContentError } from '@/lib/server/content/errors';
import type { Bundle, TemplateDb } from '@/lib/server/templates/bundle';
import {
    cachedExport,
    clearBundleCache,
} from '@/lib/server/templates/publish/bundle-cache';
import {
    hasUnsluggedRows,
    localizeTemplateBundle,
} from '@/lib/server/templates/publish/localize-template-bundle';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { translateDefaultAttacks } from '@/lib/utils/rules/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { TranslationsV2 } from '@/lib/utils/templates/i18n/keys';

function withDefaultAttacks(bundle: Bundle, t: Translator): Bundle {
    const { rules } = bundle;

    if (!isRecord(rules) || !isRecord(rules.defaultAttacks)) return bundle;

    return {
        ...bundle,
        rules: {
            ...rules,
            defaultAttacks: translateDefaultAttacks(
                rules.defaultAttacks as Ruleset['defaultAttacks'],
                t
            ),
        },
    };
}

/** Fail-closed: with a non-empty dictionary, rows without slugs (prod between deploy and backfill) would silently stay English, so re-export once and then refuse. */
export async function localizedExport(
    db: TemplateDb,
    sourceId: string,
    contentVersion: number,
    { translations, locale }: { translations: TranslationsV2; locale: Locale }
): Promise<Bundle> {
    let bundle = await cachedExport(db, sourceId, contentVersion);

    if (!Object.keys(translations).length) return bundle;

    if (hasUnsluggedRows(bundle)) {
        clearBundleCache();
        bundle = await cachedExport(db, sourceId, contentVersion);

        if (hasUnsluggedRows(bundle))
            throw new ContentError(API_ERRORS.TEMPLATE_NOT_READY, 409);
    }

    return withDefaultAttacks(
        localizeTemplateBundle(bundle, translations),
        await getTranslator(locale, 'rules')
    );
}
