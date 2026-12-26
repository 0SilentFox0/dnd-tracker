import { statusOf } from '@/lib/utils/templates/i18n/keys';
import { catalogOfPack } from '@/scripts/templates/lib/i18n/convert';
import { readTranslations } from '@/scripts/templates/lib/i18n/store';
import type { Pack } from '@/scripts/templates/lib/pack';

/** Locales of the pack whose translations are stale or missing */
export const translationGaps = (pack: Pack, dir: string): string[] => {
    const catalog = catalogOfPack(pack);

    return pack.manifest.locales
        .filter((locale) => locale !== 'en')
        .flatMap((locale) => {
            const status = statusOf(
                catalog,
                readTranslations(pack.manifest.key, locale, dir)
            );

            return status.stale.length + status.missing.length > 0
                ? [
                      `${locale}: stale ${status.stale.length}, missing ${status.missing.length}`,
                  ]
                : [];
        });
};
