import 'server-only';
import {
    DEFAULT_LOCALE,
    type Locale,
} from '@/lib/server/systems/kit/compendium';
import { runtimeTranslator } from '@/lib/server/systems/kit/compendium';
import { type Translator } from '@/lib/server/systems/kit/compendium';
import en from '@/messages/en/compendiumReport.json';
import uk from '@/messages/uk/compendiumReport.json';

const MESSAGES = { uk, en } satisfies Record<Locale, unknown>;

const cache = new Map<Locale, Translator>();

/** Sync translator for `compendiumReport.derived.*`: import text is written into the DB in the importer's locale. */
export function derivedTranslator(locale: Locale = DEFAULT_LOCALE): Translator {
    const cached = cache.get(locale);

    if (cached) return cached;

    const translator = runtimeTranslator({
        locale,
        messages: { compendiumReport: MESSAGES[locale] },
        namespace: 'compendiumReport',
    });

    cache.set(locale, translator);

    return translator;
}
